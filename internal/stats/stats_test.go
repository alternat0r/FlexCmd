package stats

import (
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

func TestTotalsAddUp(t *testing.T) {
	path := filepath.Join(t.TempDir(), "stats.json")
	var all sync.WaitGroup
	for i := range 20 { // as several windows saving at once
		all.Go(func() {
			if err := Save(path, Totals{Typed: 5, Open: 10, Longest: int64(i)}); err != nil {
				t.Error(err)
			}
		})
	}
	all.Wait()
	got := Load(path)
	if got.Typed != 100 || got.Open != 200 || got.Longest != 19 {
		t.Errorf("%+v", got)
	}
	if since := time.Since(time.Unix(got.FirstUsed, 0)); since < -time.Minute || since > time.Minute {
		t.Errorf("first used %v ago", since)
	}
}

func TestADamagedFileStartsAgain(t *testing.T) {
	path := filepath.Join(t.TempDir(), "stats.json")
	if err := os.WriteFile(path, []byte("{nonsense"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := Save(path, Totals{Launches: 1}); err != nil {
		t.Fatal(err)
	}
	if got := Load(path); got.Launches != 1 || got.FirstUsed == 0 {
		t.Errorf("%+v", got)
	}
}

// Windows restarting while the file was written can leave it empty or garbled.
// The totals must come back from the copy, not start again from nothing.
func TestARestartDuringASaveLosesNothing(t *testing.T) {
	for name, damage := range map[string][]byte{"empty": nil, "zeros": make([]byte, 64), "cut off": []byte(`{"typed":9`)} {
		t.Run(name, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "stats.json")
			for range 3 {
				if err := Save(path, Totals{Typed: 1000, Open: 60}); err != nil {
					t.Fatal(err)
				}
			}
			if err := os.WriteFile(path, damage, 0o600); err != nil {
				t.Fatal(err)
			}
			// Read at once, as the Statistics page does.
			if got := Load(path); got.Typed < 2000 {
				t.Errorf("read after damage: %+v", got)
			}
			if err := Save(path, Totals{Typed: 5}); err != nil {
				t.Fatal(err)
			}
			got := Load(path)
			if got.Typed < 2005 || got.Typed > 3005 || got.FirstUsed == 0 {
				t.Errorf("after the next save: %+v", got)
			}
			if _, err := os.Stat(path + ".damaged"); err != nil && len(damage) > 0 {
				t.Errorf("the damaged file was not kept aside: %v", err)
			}
		})
	}
}
