//go:build windows

package main

import (
	"image"
	"time"
	"unsafe"

	"github.com/kbinani/screenshot"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

var (
	user32         = windows.NewLazySystemDLL("user32.dll")
	pSendInput     = user32.NewProc("SendInput")
	pSetCursorPos  = user32.NewProc("SetCursorPos")
	pMapVirtualKey = user32.NewProc("MapVirtualKeyW")
	pDpiCtx        = user32.NewProc("SetProcessDpiAwarenessContext")
	pDpiAware      = user32.NewProc("SetProcessDPIAware")
	pOpenInputDesk = user32.NewProc("OpenInputDesktop")
	pSetThreadDesk = user32.NewProc("SetThreadDesktop")
	mutex          windows.Handle
)

const runKey = `Software\Microsoft\Windows\CurrentVersion\Run`

func osName() string { return "windows" }

func setupPlatform() {
	// Physical pixels everywhere, so captures and cursor positions line up on scaled displays.
	if pDpiCtx.Find() == nil {
		pDpiCtx.Call(^uintptr(3)) // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 (-4)
	} else {
		pDpiAware.Call()
	}
}

func singleInstance() bool {
	name, _ := windows.UTF16PtrFromString(`Local\WezzetRemoteAgent`)
	for i := 0; i < 40; i++ { // an update restart briefly overlaps the old process
		h, err := windows.CreateMutex(nil, false, name)
		if err == nil {
			mutex = h
			return true
		}
		if h != 0 {
			windows.CloseHandle(h)
		}
		time.Sleep(500 * time.Millisecond)
	}
	return false
}

func releaseInstance() {
	if mutex != 0 {
		windows.CloseHandle(mutex)
		mutex = 0
	}
}

func unregisterStartup() {
	if k, err := registry.OpenKey(registry.CURRENT_USER, runKey, registry.SET_VALUE); err == nil {
		k.DeleteValue("WezzetRemote")
		k.Close()
	}
}

func displays() []image.Rectangle {
	n := screenshot.NumActiveDisplays()
	out := make([]image.Rectangle, 0, n)
	for i := 0; i < n; i++ {
		out = append(out, screenshot.GetDisplayBounds(i))
	}
	return out
}

func capture(d int) (*image.RGBA, error) {
	ds := displays()
	if d >= len(ds) {
		d = 0
	}
	if len(ds) == 0 {
		return nil, windows.ERROR_NOT_FOUND
	}
	img, err := screenshot.CaptureRect(ds[d])
	if err != nil {
		followDesktop()
		img, err = screenshot.CaptureRect(ds[d])
	}
	if err == nil {
		img.Rect = img.Rect.Sub(img.Rect.Min)
	}
	return img, err
}

// followDesktop switches this thread to the desktop that has input (helps after a lock/unlock).
func followDesktop() {
	h, _, _ := pOpenInputDesk.Call(0, 0, 0x10000000) // GENERIC_ALL
	if h != 0 {
		pSetThreadDesk.Call(h)
	}
}

type mouseInput struct {
	typ   uint32
	_     uint32
	dx    int32
	dy    int32
	data  uint32
	flags uint32
	time  uint32
	_     uint32
	extra uintptr
}

type keyInput struct {
	typ   uint32
	_     uint32
	vk    uint16
	scan  uint16
	flags uint32
	time  uint32
	_     uint32
	extra uintptr
	_     [8]byte
}

func sendMouse(flags uint32, data int32) {
	in := mouseInput{typ: 0, flags: flags, data: uint32(data)}
	pSendInput.Call(1, uintptr(unsafe.Pointer(&in)), unsafe.Sizeof(in))
}

func sendKey(vk, scan uint16, flags uint32) {
	in := keyInput{typ: 1, vk: vk, scan: scan, flags: flags}
	pSendInput.Call(1, uintptr(unsafe.Pointer(&in)), unsafe.Sizeof(in))
}

func mouseMove(x, y int) { pSetCursorPos.Call(uintptr(int32(x)), uintptr(int32(y))) }

func mouseButton(b int, down bool) {
	f := [][2]uint32{{0x2, 0x4}, {0x20, 0x40}, {0x8, 0x10}} // left, middle, right: down, up
	if b < 0 || b > 2 {
		return
	}
	if down {
		sendMouse(f[b][0], 0)
	} else {
		sendMouse(f[b][1], 0)
	}
}

func wheel(dy, dx int) {
	if dy != 0 {
		sendMouse(0x0800, int32(dy))
	}
	if dx != 0 {
		sendMouse(0x1000, int32(dx))
	}
}

func key(vk uint16, down bool) {
	scan, _, _ := pMapVirtualKey.Call(uintptr(vk), 0)
	var f uint32
	if extVK[vk] {
		f |= 1
	}
	if !down {
		f |= 2
	}
	sendKey(vk, uint16(scan), f)
}

func typeText(s string) {
	for _, r := range s {
		if r == '\n' {
			key(0x0D, true)
			key(0x0D, false)
			continue
		}
		if r == '\r' {
			continue
		}
		for _, u := range windows.StringToUTF16(string(r)) {
			if u == 0 {
				continue
			}
			sendKey(0, u, 4)   // KEYEVENTF_UNICODE
			sendKey(0, u, 4|2) // + KEYUP
		}
	}
}
