//go:build !darwin && !linux

package figmatransfer

import "os/exec"

func isolatePreviewProcess(cmd *exec.Cmd) {}
