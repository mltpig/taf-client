// Copied into an isolated module alongside due-server/internal/pvp by record.cjs.
// Choose whole, unmodified events from legal matches. The renderer cuts the
// camera to these actions and keeps the original round in the capture log.
package main

import (
	"encoding/json"
	"fmt"
	"local/internal/pvp"
	"os"
	"slices"
)

type take struct {
	Log   pvp.Round `json:"log"`
	Index int       `json:"index"`
	score int
}

type shot struct {
	ID       int    `json:"id"`
	Stage    string `json:"stage"`
	Mechanic string `json:"mechanic"`
	Beats    int    `json:"beats"`
	Cast     take   `json:"cast"`
	Receive  take   `json:"receive"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	r, err := pvp.Load()
	must(err)
	var shots []shot
	for i, stage := range pvp.StoryStages() {
		r, err := r.ForStory(i)
		must(err)
		lord := -1 - stage.Foes[0]
		if lord != -1-i {
			panic(fmt.Sprintf("unexpected lord %d on stage %d", lord, i+1))
		}
		s := shot{ID: i + 1, Stage: stage.Name, Mechanic: stage.Mechanic, Beats: r.Story.Beasts[0].Beats}
		// Rotate legal hero positions to vary the target and find full chains.
		// Keep the camera clear of the far edge and prefer surviving targets.
		presets := [][]int{r.Default.Cells, {2, 1, 4, 5, 8}, {2, 4, 5, 7, 8}}
		for run := range 2 * len(r.Default.Team) * len(presets) {
			rotation := run % len(r.Default.Team)
			f := r.Default
			f.Cells = presets[(run/len(r.Default.Team))%len(presets)]
			f.Cells = append(slices.Clone(f.Cells[rotation:]), f.Cells[:rotation]...)
			b, err := r.StartStory(i, f)
			must(err)
			for b.Reason == "pending" {
				ai := r.StoryOrder(i, &b)
				var order pvp.Order
				if run >= len(r.Default.Team)*len(presets) {
					for _, skill := range r.Skills {
						focus := pvp.Order{Skill: skill.ID, Target: lord}
						if skill.Mode == "focus" && r.ValidOrder(&b, 0, focus) {
							order = focus
						}
					}
				}
				must(r.ResolveStory(i, &b, [2]pvp.Order{order, ai}, [2]bool{}))
				log := b.Rounds[len(b.Rounds)-1]
				for j, e := range log.Events {
					if e.Dodge || e.Immune || e.Hits[0].Damage == 0 {
						continue
					}
					if e.Target == lord {
						score := 30 - log.Round
						if e.Hits[len(e.Hits)-1].HP > 0 {
							score += 60
						}
						if e.Kind == "ultimate" {
							score += 30
						}
						if e.Hero == f.Team[i%len(f.Team)] {
							score += 15
						}
						if score > s.Receive.score {
							s.Receive = take{log, j, score}
						}
					}
					if e.Hero != lord || e.Kind != "ultimate" || len(e.Hits) != s.Beats {
						continue
					}
					score := 40 - log.Round
					if e.Hits[len(e.Hits)-1].HP > 0 {
						score += 90
					}
					for _, u := range log.Start {
						if u.HP > 0 {
							score += 2
						}
						if u.ID == e.Target {
							score += 11 * (u.Cell % 3)
							if u.ID == f.Team[i%len(f.Team)] {
								score += 8
							}
						}
					}
					if score > s.Cast.score {
						s.Cast = take{log, j, score}
					}
				}
			}
		}
		if s.Cast.score == 0 || s.Receive.score == 0 {
			panic(fmt.Sprintf("stage %d, missing cast or counterattack (%d/%d)", s.ID, s.Cast.score, s.Receive.score))
		}
		shots = append(shots, s)
	}
	must(json.NewEncoder(os.Stdout).Encode(map[string]any{
		"shots": shots, "team": r.Default.Team, "rageMax": r.RageMax, "hold": r.UltimateHoldMs,
	}))
}
