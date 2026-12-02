package main

import (
	"bytes"
	"encoding/json"
	"image"
	"image/jpeg"
	"log"
	"sync"
	"time"

	"github.com/pion/webrtc/v4"
	"golang.org/x/image/draw"
)

// One browser viewer. Frames go out as a JSON header {"t":"f",...} then binary chunks; the viewer
// acks each frame, so at most one frame is in flight and a slow link just gets fewer frames.
type peer struct {
	pc      *webrtc.PeerConnection
	dc      *webrtc.DataChannel
	ack     chan struct{}
	done    chan struct{}
	once    sync.Once
	mu      sync.Mutex
	display int
	quality int
	maxW    int
	full    bool
}

var (
	peersMu sync.Mutex
	peers   = map[string]*peer{}
)

func closePeer(sess string) {
	peersMu.Lock()
	p := peers[sess]
	delete(peers, sess)
	peersMu.Unlock()
	if p != nil {
		p.close()
	}
}

func (p *peer) close() {
	p.once.Do(func() { close(p.done); p.pc.Close() })
}

func startPeer(m msg) {
	var o struct {
		SDP string `json:"sdp"`
		ICE []struct {
			URLs       json.RawMessage `json:"urls"`
			Username   string          `json:"username"`
			Credential string          `json:"credential"`
		} `json:"ice"`
	}
	if err := json.Unmarshal(m.Data, &o); err != nil || o.SDP == "" {
		log.Println("bad offer:", err)
		return
	}
	var ice []webrtc.ICEServer
	for _, x := range o.ICE { // urls may be one string or a list
		var us []string
		if json.Unmarshal(x.URLs, &us) != nil {
			var u string
			json.Unmarshal(x.URLs, &u)
			us = []string{u}
		}
		ice = append(ice, webrtc.ICEServer{URLs: us, Username: x.Username, Credential: x.Credential})
	}
	peersMu.Lock()
	n := len(peers)
	peersMu.Unlock()
	if n >= 4 {
		reply(m.Sess, "answer", map[string]string{"error": "Too many viewers on this device."})
		return
	}
	pc, err := webrtc.NewPeerConnection(webrtc.Configuration{ICEServers: ice})
	if err != nil { // an ICE server we can't parse: fall back to STUN only
		log.Println("ice:", err)
		pc, err = webrtc.NewPeerConnection(webrtc.Configuration{ICEServers: []webrtc.ICEServer{{URLs: []string{"stun:stun.cloudflare.com:3478"}}}})
		if err != nil {
			return
		}
	}
	p := &peer{pc: pc, ack: make(chan struct{}, 1), done: make(chan struct{}), quality: 60, maxW: 1920, full: true}
	peersMu.Lock()
	peers[m.Sess] = p
	peersMu.Unlock()
	pc.OnConnectionStateChange(func(s webrtc.PeerConnectionState) {
		log.Println("viewer", m.Sess[:6], s)
		if s == webrtc.PeerConnectionStateFailed || s == webrtc.PeerConnectionStateClosed || s == webrtc.PeerConnectionStateDisconnected {
			closePeer(m.Sess)
		}
	})
	pc.OnDataChannel(func(dc *webrtc.DataChannel) {
		p.dc = dc
		dc.OnOpen(func() { go p.stream() })
		dc.OnMessage(func(d webrtc.DataChannelMessage) {
			if d.IsString {
				p.input(d.Data)
			}
		})
		dc.OnClose(func() { closePeer(m.Sess) })
	})
	if err := pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeOffer, SDP: o.SDP}); err != nil {
		log.Println("offer:", err)
		closePeer(m.Sess)
		return
	}
	ans, err := pc.CreateAnswer(nil)
	if err != nil {
		log.Println("answer:", err)
		closePeer(m.Sess)
		return
	}
	gathered := webrtc.GatheringCompletePromise(pc)
	pc.SetLocalDescription(ans)
	select {
	case <-gathered:
	case <-time.After(8 * time.Second):
	}
	log.Println("answering", m.Sess[:6])
	reply(m.Sess, "answer", map[string]string{"sdp": pc.LocalDescription().SDP})
	// Nobody connected within a minute: drop it.
	time.AfterFunc(time.Minute, func() {
		if pc.ConnectionState() != webrtc.PeerConnectionStateConnected {
			closePeer(m.Sess)
		}
	})
}

func (p *peer) send(v any) error {
	b, _ := json.Marshal(v)
	return p.dc.SendText(string(b))
}

func hello() map[string]any {
	ds := []map[string]int{}
	for _, r := range displays() {
		ds = append(ds, map[string]int{"x": r.Min.X, "y": r.Min.Y, "w": r.Dx(), "h": r.Dy()})
	}
	return map[string]any{"t": "hello", "displays": ds, "ver": version, "os": osName()}
}

func (p *peer) stream() {
	p.send(hello())
	var prev *image.RGBA
	var buf bytes.Buffer
	p.ack <- struct{}{}
	for {
		select {
		case <-p.done:
			return
		case <-p.ack:
		case <-time.After(5 * time.Second): // lost ack: carry on
		}
		for {
			select {
			case <-p.done:
				return
			default:
			}
			start := time.Now()
			p.mu.Lock()
			d, q, mw, full := p.display, p.quality, p.maxW, p.full
			p.full = false
			p.mu.Unlock()
			img, err := grab(d, mw)
			if err != nil {
				time.Sleep(500 * time.Millisecond)
				continue
			}
			if full || prev == nil || prev.Rect != img.Rect {
				prev = nil
			}
			r := changed(prev, img)
			if r.Empty() {
				time.Sleep(50 * time.Millisecond)
				continue
			}
			prev = img
			buf.Reset()
			if jpeg.Encode(&buf, img.SubImage(r), &jpeg.Options{Quality: q}) != nil {
				continue
			}
			b := buf.Bytes()
			if p.send(map[string]any{"t": "f", "x": r.Min.X, "y": r.Min.Y, "w": r.Dx(), "h": r.Dy(), "W": img.Rect.Dx(), "H": img.Rect.Dy(), "n": len(b)}) != nil {
				return
			}
			for i := 0; i < len(b); i += 60000 {
				e := i + 60000
				if e > len(b) {
					e = len(b)
				}
				if p.dc.Send(b[i:e]) != nil {
					return
				}
			}
			if el := time.Since(start); el < 40*time.Millisecond {
				time.Sleep(40*time.Millisecond - el)
			}
			break
		}
	}
}

// grab captures display d, scaled down to at most maxW pixels wide.
func grab(d, maxW int) (*image.RGBA, error) {
	img, err := capture(d)
	if err != nil || maxW <= 0 || img.Rect.Dx() <= maxW {
		return img, err
	}
	h := img.Rect.Dy() * maxW / img.Rect.Dx()
	out := image.NewRGBA(image.Rect(0, 0, maxW, h))
	draw.ApproxBiLinear.Scale(out, out.Rect, img, img.Rect, draw.Src, nil)
	return out, nil
}

// changed returns the bounding box of pixels that differ from prev (all of b when prev is nil), on an 8 px grid.
func changed(prev, b *image.RGBA) image.Rectangle {
	R := b.Rect
	if prev == nil {
		return R
	}
	w, s := R.Dx()*4, b.Stride
	row := func(y int) ([]byte, []byte) { return prev.Pix[y*s : y*s+w], b.Pix[y*s : y*s+w] }
	top, bot := -1, -1
	for y := 0; y < R.Dy(); y++ {
		if a, c := row(y); !bytes.Equal(a, c) {
			top = y
			break
		}
	}
	if top < 0 {
		return image.Rectangle{}
	}
	for y := R.Dy() - 1; y >= top; y-- {
		if a, c := row(y); !bytes.Equal(a, c) {
			bot = y
			break
		}
	}
	left, right := R.Dx(), 0
	for y := top; y <= bot; y++ {
		a, c := row(y)
		for x := 0; x < left; x++ {
			if a[x*4] != c[x*4] || a[x*4+1] != c[x*4+1] || a[x*4+2] != c[x*4+2] {
				left = x
				break
			}
		}
		for x := R.Dx() - 1; x > right; x-- {
			if a[x*4] != c[x*4] || a[x*4+1] != c[x*4+1] || a[x*4+2] != c[x*4+2] {
				right = x
				break
			}
		}
	}
	if right < left {
		right = left
	}
	r := image.Rect(left&^7, top&^7, (right+8)&^7, (bot+8)&^7)
	return r.Intersect(R)
}

// input handles viewer events. Positions are 0..1 within the shown display.
func (p *peer) input(raw []byte) {
	var e struct {
		T  string  `json:"t"`
		X  float64 `json:"x"`
		Y  float64 `json:"y"`
		B  int     `json:"b"`
		D  bool    `json:"d"`
		DX int     `json:"dx"`
		DY int     `json:"dy"`
		C  string  `json:"c"`
		S  string  `json:"s"`
		I  int     `json:"i"`
		Q  int     `json:"q"`
		W  int     `json:"w"`
	}
	if json.Unmarshal(raw, &e) != nil {
		return
	}
	p.mu.Lock()
	disp := p.display
	p.mu.Unlock()
	switch e.T {
	case "ack":
		select {
		case p.ack <- struct{}{}:
		default:
		}
	case "m":
		ds := displays()
		if disp < len(ds) {
			r := ds[disp]
			mouseMove(r.Min.X+int(e.X*float64(r.Dx())), r.Min.Y+int(e.Y*float64(r.Dy())))
		}
	case "b":
		mouseButton(e.B, e.D)
	case "w":
		wheel(e.DY, e.DX)
	case "k":
		if vk, ok := codeVK[e.C]; ok {
			key(vk, e.D)
		}
	case "tx":
		typeText(e.S)
	case "set":
		p.mu.Lock()
		if e.I >= 0 && e.I < len(displays()) {
			p.display = e.I
		}
		if e.Q >= 20 && e.Q <= 95 {
			p.quality = e.Q
		}
		if e.W >= 0 && e.W <= 4096 {
			p.maxW = e.W
		}
		p.full = true
		p.mu.Unlock()
	case "full":
		p.mu.Lock()
		p.full = true
		p.mu.Unlock()
	}
}
