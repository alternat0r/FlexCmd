package banner

// The banner's lettering. All of it is plain ASCII without " or %, which Command
// Prompt could not be handed, and narrow enough for a pane at half width.

import (
	"math/rand/v2"
	"strings"
	"sync"
)

// Styles are the ways of writing FLEXCMD. The first is the usual one.
var Styles = []string{
	// Standard
	` _____ _           ____               _
|  ___| | _____  _/ ___|_ __ ___   __| |
| |_  | |/ _ \ \/ / |   | '_ ` + "`" + ` _ \ / _` + "`" + ` |
|  _| | |  __/>  <| |___| | | | | | (_| |
|_|   |_|\___/_/\_\\____|_| |_| |_|\__,_|`,
	// Slant
	`    ________          ______               __
   / ____/ /__  _  __/ ____/___ ___  ____/ /
  / /_  / / _ \| |/_/ /   / __ ` + "`" + `__ \/ __  /
 / __/ / /  __/>  </ /___/ / / / / / /_/ /
/_/   /_/\___/_/|_|\____/_/ /_/ /_/\__,_/`,
	// Small
	` ___ _        ___           _
| __| |_____ / __|_ __  __| |
| _|| / -_) \ / (__| '  \/ _` + "`" + ` |
|_| |_\___/_\_\\___|_|_|_\__,_|`,
	// Hash
	` #####  #      #####  #   #   ####  #   #  ####
 #      #      #       # #   #      ## ##  #   #
 ####   #      ####     #    #      # # #  #   #
 #      #      #       # #   #      #   #  #   #
 #      #####  #####  #   #   ####  #   #  ####`,
	// At signs
	` @@@@@  @      @@@@@  @   @   @@@@  @   @  @@@@
 @      @      @       @ @   @      @@ @@  @   @
 @@@@   @      @@@@     @    @      @ @ @  @   @
 @      @      @       @ @   @      @   @  @   @
 @      @@@@@  @@@@@  @   @   @@@@  @   @  @@@@`,
	// Rails
	` =====  =      =====  =   =   ====  =   =  ====
 =      =      =       = =   =      == ==  =   =
 ====   =      ====     =    =      = = =  =   =
 =      =      =       = =   =      =   =  =   =
 =      =====  =====  =   =   ====  =   =  ====`,
	// Dots
	` ooooo  o      ooooo  o   o   oooo  o   o  oooo
 o      o      o       o o   o      oo oo  o   o
 oooo   o      oooo     o    o      o o o  o   o
 o      o      o       o o   o      o   o  o   o
 o      ooooo  ooooo  o   o   oooo  o   o  oooo`,
}

var lastStyle struct {
	sync.Mutex
	index int
}

// Art gives the lettering and the line under it. A random one is never
// the one that was given last.
func Art(random bool) []string {
	index := 0
	if random {
		lastStyle.Lock()
		index = rand.IntN(len(Styles) - 1)
		if index >= lastStyle.index {
			index++
		}
		lastStyle.index = index
		lastStyle.Unlock()
	}
	return append(strings.Split(Styles[index], "\n"), " Flexible Cmd")
}
