package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image/jpeg"
	"strings"
	"time"
)

// AI agent commands, relayed by wezzet.com. Coordinates are in screenshot pixels: a screenshot of a
// display wider than aiW is scaled down to aiW, and click/move positions are scaled back up.
const aiW = 1280

type cmd struct {
	A      string `json:"a"`
	X      int    `json:"x"`
	Y      int    `json:"y"`
	X2     int    `json:"x2"`
	Y2     int    `json:"y2"`
	Button string `json:"button"`
	Double bool   `json:"double"`
	Text   string `json:"text"`
	Keys   string `json:"keys"`
	DY     int    `json:"dy"`
	D      int    `json:"display"`
}

func runCmd(m msg) {
	var c cmd
	if json.Unmarshal(m.Data, &c) != nil {
		return
	}
	res := doCmd(c)
	reply(m.Sess, "res", res)
}

func doCmd(c cmd) map[string]any {
	ds := displays()
	if len(ds) == 0 {
		return map[string]any{"error": "No display found. Is someone signed in on this device?"}
	}
	if c.D < 0 || c.D >= len(ds) {
		return map[string]any{"error": fmt.Sprintf("display must be 0 to %d", len(ds)-1)}
	}
	r := ds[c.D]
	f := 1.0
	if r.Dx() > aiW {
		f = float64(r.Dx()) / aiW
	}
	pt := func(x, y int) (int, int) { return r.Min.X + int(float64(x)*f), r.Min.Y + int(float64(y)*f) }
	btn := map[string]int{"": 0, "left": 0, "right": 2, "middle": 1}[strings.ToLower(c.Button)]
	settle := func() { time.Sleep(60 * time.Millisecond) }
	switch c.A {
	case "screenshot":
		img, err := grab(c.D, aiW)
		if err != nil {
			return map[string]any{"error": "Could not capture the screen: " + err.Error()}
		}
		var b bytes.Buffer
		jpeg.Encode(&b, img, &jpeg.Options{Quality: 70})
		return map[string]any{"ok": true, "img": base64.StdEncoding.EncodeToString(b.Bytes()),
			"text": fmt.Sprintf("Display %d of %d, %dx%d image (screen is %dx%d). Use these image pixels for x and y.", c.D, len(ds), img.Rect.Dx(), img.Rect.Dy(), r.Dx(), r.Dy())}
	case "click":
		mouseMove(pt(c.X, c.Y))
		settle()
		n := 1
		if c.Double {
			n = 2
		}
		for i := 0; i < n; i++ {
			mouseButton(btn, true)
			mouseButton(btn, false)
		}
		return map[string]any{"ok": true, "text": fmt.Sprintf("Clicked %s at %d,%d.", map[int]string{0: "left", 1: "middle", 2: "right"}[btn], c.X, c.Y)}
	case "move":
		mouseMove(pt(c.X, c.Y))
		return map[string]any{"ok": true, "text": "Moved."}
	case "drag":
		mouseMove(pt(c.X, c.Y))
		settle()
		mouseButton(btn, true)
		for i := 1; i <= 10; i++ {
			settle()
			mouseMove(pt(c.X+(c.X2-c.X)*i/10, c.Y+(c.Y2-c.Y)*i/10))
		}
		mouseButton(btn, false)
		return map[string]any{"ok": true, "text": "Dragged."}
	case "scroll":
		if c.X != 0 || c.Y != 0 {
			mouseMove(pt(c.X, c.Y))
			settle()
		}
		wheel(-c.DY*120, 0)
		return map[string]any{"ok": true, "text": "Scrolled."}
	case "type":
		if len(c.Text) > 5000 {
			return map[string]any{"error": "text is limited to 5000 characters"}
		}
		typeText(c.Text)
		return map[string]any{"ok": true, "text": fmt.Sprintf("Typed %d characters.", len([]rune(c.Text)))}
	case "key":
		var vks []uint16
		for _, k := range strings.Split(strings.ToLower(strings.ReplaceAll(c.Keys, " ", "")), "+") {
			vk, ok := nameVK(k)
			if !ok {
				return map[string]any{"error": "unknown key: " + k}
			}
			vks = append(vks, vk)
		}
		for _, vk := range vks {
			key(vk, true)
		}
		for i := len(vks) - 1; i >= 0; i-- {
			key(vks[i], false)
		}
		return map[string]any{"ok": true, "text": "Pressed " + c.Keys + "."}
	case "info":
		h := hello()
		h["t"] = nil
		b, _ := json.Marshal(h)
		return map[string]any{"ok": true, "text": string(b)}
	}
	return map[string]any{"error": "unknown action"}
}
