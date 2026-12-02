// Wezzet Remote device agent. Runs as the signed-in user (no admin, no service), keeps one
// long-poll open to wezzet.com for connection offers and AI agent commands, and streams the
// screen to the owner's browser over a peer-to-peer WebRTC data channel (pion/webrtc, MIT).
// Pairing and install are done by https://wezzet.com/remote/install.ps1.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"sync"
	"time"
)

const version = "1.0.0"

type config struct {
	Server string `json:"server"`
	ID     string `json:"id"`
	Token  string `json:"token"`
}

var (
	cfg     config
	exePath string
	cfgPath string
	client  = &http.Client{Timeout: 90 * time.Second}
)

type msg struct {
	ID   int64           `json:"id"`
	Sess string          `json:"sess"`
	Kind string          `json:"kind"`
	Data json.RawMessage `json:"data"`
}

type pollResp struct {
	Msgs   []msg  `json:"msgs"`
	Ver    string `json:"ver"`
	Update string `json:"update"`
	Sha    string `json:"sha"`
}

func main() {
	exePath, _ = os.Executable()
	dir := filepath.Dir(exePath)
	cfgPath = filepath.Join(dir, "config.json")
	os.Remove(exePath + ".old")
	if len(os.Args) > 1 && os.Args[1] == "uninstall" {
		removeSelf()
		return
	}
	if lf, err := os.OpenFile(filepath.Join(dir, "agent.log"), os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0600); err == nil {
		log.SetOutput(lf)
	}
	b, err := os.ReadFile(cfgPath)
	if err != nil || json.Unmarshal(b, &cfg) != nil || cfg.Token == "" {
		log.Println("not paired: run the install command from wezzet.com/remote")
		return
	}
	if cfg.Server == "" {
		cfg.Server = "https://wezzet.com"
	}
	if !singleInstance() {
		log.Println("already running")
		return
	}
	setupPlatform()
	log.Println("Wezzet Remote", version, "device", cfg.ID)
	run()
}

// api calls the site with the device token. out may be nil.
func api(method, path string, body any, out any) (int, error) {
	var rd io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	}
	req, _ := http.NewRequest(method, cfg.Server+path, rd)
	req.Header.Set("Authorization", "Bearer "+cfg.Token)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "WezzetRemote/"+version)
	res, err := client.Do(req)
	if err != nil {
		return 0, err
	}
	defer res.Body.Close()
	if out != nil && res.StatusCode < 300 {
		err = json.NewDecoder(res.Body).Decode(out)
	} else {
		io.Copy(io.Discard, res.Body)
	}
	return res.StatusCode, err
}

func run() {
	var last int64
	wait := 5 * time.Second
	for {
		var r pollResp
		code, err := api("GET", "/api/remote/poll?last="+strconv.FormatInt(last, 10)+"&v="+version+"&os="+osName(), nil, &r)
		if code == 401 || code == 410 {
			log.Println("device was removed from the account")
			removeSelf()
			return
		}
		if err != nil || code >= 300 {
			log.Println("poll:", code, err)
			time.Sleep(wait)
			if wait < time.Minute {
				wait *= 2
			}
			continue
		}
		wait = 5 * time.Second
		if r.Update != "" && r.Ver != "" && r.Ver != version {
			update(r.Update, r.Sha)
		}
		for _, m := range r.Msgs {
			if m.ID > last {
				last = m.ID
			}
			m := m
			switch m.Kind {
			case "offer":
				go startPeer(m)
			case "cmd":
				go runCmd(m)
			case "bye":
				closePeer(m.Sess)
			}
		}
	}
}

func reply(sess, kind string, data any) {
	for i := 0; i < 3; i++ {
		code, err := api("POST", "/api/remote/reply", map[string]any{"sess": sess, "kind": kind, "data": data}, nil)
		if err == nil && code < 500 {
			return
		}
		time.Sleep(time.Second)
	}
}

// update swaps in a new build: Windows lets a running exe be renamed, not overwritten.
var updating sync.Mutex

func update(url, sha string) {
	if !updating.TryLock() {
		return
	}
	defer updating.Unlock()
	res, err := client.Get(url)
	if err != nil {
		return
	}
	defer res.Body.Close()
	b, err := io.ReadAll(io.LimitReader(res.Body, 64<<20))
	sum := sha256.Sum256(b)
	if err != nil || res.StatusCode != 200 || len(b) < 1<<20 || (sha != "" && hex.EncodeToString(sum[:]) != sha) {
		log.Println("update download failed")
		return
	}
	if os.WriteFile(exePath+".new", b, 0700) != nil {
		return
	}
	os.Remove(exePath + ".old")
	if os.Rename(exePath, exePath+".old") != nil {
		return
	}
	if os.Rename(exePath+".new", exePath) != nil {
		os.Rename(exePath+".old", exePath)
		return
	}
	log.Println("updated, restarting")
	releaseInstance()
	if exec.Command(exePath).Start() == nil {
		os.Exit(0)
	}
}

func removeSelf() {
	os.Remove(cfgPath)
	unregisterStartup()
	fmt.Println("Wezzet Remote removed from this device.")
	os.Exit(0)
}
