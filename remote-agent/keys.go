package main

import "strings"

// Browser KeyboardEvent.code to Windows virtual-key codes.
var codeVK = map[string]uint16{
	"Enter": 0x0D, "Escape": 0x1B, "Backspace": 0x08, "Tab": 0x09, "Space": 0x20,
	"ShiftLeft": 0xA0, "ShiftRight": 0xA1, "ControlLeft": 0xA2, "ControlRight": 0xA3, "AltLeft": 0xA4, "AltRight": 0xA5,
	"MetaLeft": 0x5B, "MetaRight": 0x5C, "ContextMenu": 0x5D, "CapsLock": 0x14, "NumLock": 0x90, "ScrollLock": 0x91,
	"ArrowLeft": 0x25, "ArrowUp": 0x26, "ArrowRight": 0x27, "ArrowDown": 0x28,
	"Insert": 0x2D, "Delete": 0x2E, "Home": 0x24, "End": 0x23, "PageUp": 0x21, "PageDown": 0x22,
	"PrintScreen": 0x2C, "Pause": 0x13,
	"Minus": 0xBD, "Equal": 0xBB, "BracketLeft": 0xDB, "BracketRight": 0xDD, "Backslash": 0xDC, "Semicolon": 0xBA,
	"Quote": 0xDE, "Backquote": 0xC0, "Comma": 0xBC, "Period": 0xBE, "Slash": 0xBF, "IntlBackslash": 0xE2,
	"NumpadMultiply": 0x6A, "NumpadAdd": 0x6B, "NumpadSubtract": 0x6D, "NumpadDecimal": 0x6E, "NumpadDivide": 0x6F, "NumpadEnter": 0x0D,
	"AudioVolumeMute": 0xAD, "AudioVolumeDown": 0xAE, "AudioVolumeUp": 0xAF, "MediaPlayPause": 0xB3,
}

// Keys whose scan codes need the extended flag.
var extVK = map[uint16]bool{0x25: true, 0x26: true, 0x27: true, 0x28: true, 0x2D: true, 0x2E: true, 0x24: true, 0x23: true,
	0x21: true, 0x22: true, 0xA3: true, 0xA5: true, 0x5B: true, 0x5C: true, 0x5D: true, 0x6F: true, 0x90: true, 0x2C: true}

func init() {
	for c := 'A'; c <= 'Z'; c++ {
		codeVK["Key"+string(c)] = uint16(c)
	}
	for d := '0'; d <= '9'; d++ {
		codeVK["Digit"+string(d)] = uint16(d)
		codeVK["Numpad"+string(d)] = uint16(0x60 + d - '0')
	}
	for i := 1; i <= 24; i++ {
		codeVK["F"+itoa(i)] = uint16(0x6F + i)
	}
}

func itoa(i int) string {
	if i < 10 {
		return string(rune('0' + i))
	}
	return string(rune('0'+i/10)) + string(rune('0'+i%10))
}

// Key names for AI agents ("ctrl+c", "win+r", "enter"). Also accepts browser codes.
var names = map[string]uint16{"ctrl": 0xA2, "control": 0xA2, "shift": 0xA0, "alt": 0xA4, "win": 0x5B, "windows": 0x5B, "meta": 0x5B, "cmd": 0x5B, "super": 0x5B,
	"enter": 0x0D, "return": 0x0D, "esc": 0x1B, "escape": 0x1B, "tab": 0x09, "space": 0x20, "backspace": 0x08, "delete": 0x2E, "del": 0x2E, "insert": 0x2D,
	"up": 0x26, "down": 0x28, "left": 0x25, "right": 0x27, "home": 0x24, "end": 0x23, "pageup": 0x21, "pagedown": 0x22, "capslock": 0x14,
	"printscreen": 0x2C, "menu": 0x5D, "-": 0xBD, "=": 0xBB, ",": 0xBC, ".": 0xBE, "/": 0xBF, ";": 0xBA, "'": 0xDE, "[": 0xDB, "]": 0xDD, "\\": 0xDC, "`": 0xC0,
	"volumeup": 0xAF, "volumedown": 0xAE, "mute": 0xAD, "playpause": 0xB3}

func nameVK(k string) (uint16, bool) {
	if v, ok := names[k]; ok {
		return v, true
	}
	if len(k) == 1 && (k[0] >= 'a' && k[0] <= 'z' || k[0] >= '0' && k[0] <= '9') {
		return uint16(strings.ToUpper(k)[0]), true
	}
	if len(k) >= 2 && k[0] == 'f' {
		for i := 1; i <= 24; i++ {
			if k[1:] == itoa(i) {
				return uint16(0x6F + i), true
			}
		}
	}
	for c, v := range codeVK {
		if strings.ToLower(c) == k {
			return v, true
		}
	}
	return 0, false
}
