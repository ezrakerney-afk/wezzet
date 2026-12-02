//go:build !windows

package main

import (
	"image"
	"image/color"
	"log"
	"runtime"
	"time"
)

// Stand-ins so the agent builds and can be tested on Linux/macOS: a moving test pattern, input is logged.
func setupPlatform()               {}
func osName() string               { return runtime.GOOS }
func singleInstance() bool         { return true }
func releaseInstance()             {}
func unregisterStartup()           {}
func displays() []image.Rectangle  { return []image.Rectangle{image.Rect(0, 0, 800, 450)} }
func mouseMove(x, y int)           { log.Println("move", x, y) }
func mouseButton(b int, down bool) { log.Println("button", b, down) }
func wheel(dy, dx int)             { log.Println("wheel", dy, dx) }
func key(vk uint16, down bool)     { log.Println("key", vk, down) }
func typeText(s string)            { log.Println("type", s) }

func capture(d int) (*image.RGBA, error) {
	img := image.NewRGBA(image.Rect(0, 0, 800, 450))
	t := int(time.Now().UnixMilli()/100) % 800
	for y := 0; y < 450; y++ {
		for x := 0; x < 800; x++ {
			c := color.RGBA{uint8(x / 4), uint8(y / 2), 120, 255}
			if x > t && x < t+40 {
				c = color.RGBA{189, 31, 41, 255}
			}
			img.Set(x, y, c)
		}
	}
	return img, nil
}
