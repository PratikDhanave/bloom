// Package main provides Pareto plot export for SD-Bench results.
// Supports PNG and SVG output via simple SVG generation (no external deps).
package main

import (
	"fmt"
	"os"
	"strings"
)

// PlotConfig holds configuration for the Pareto plot.
type PlotConfig struct {
	Width       int
	Height      int
	Margin      Margin
	Title       string
	XLabel      string
	YLabel      string
	ShowGrid    bool
	ShowLegend  bool
}

// Margin defines plot margins.
type Margin struct {
	Top, Right, Bottom, Left int
}

// Point represents a data point on the plot.
type Point struct {
	X, Y      float64
	Label     string
	Provider  string
	Size      float64
	Color     string
}

// PlotData holds all data for the Pareto plot.
type PlotData struct {
	Points      []Point
	XMin, XMax  float64
	YMin, YMax  float64
	Config      PlotConfig
}

// DefaultPlotConfig returns a sensible default configuration.
func DefaultPlotConfig() PlotConfig {
	return PlotConfig{
		Width:      800,
		Height:     600,
		Margin:     Margin{Top: 50, Right: 50, Bottom: 80, Left: 80},
		Title:      "SD-Bench Pareto Frontier: Accuracy vs Cost",
		XLabel:     "Mean Cost (USD)",
		YLabel:     "Accuracy (%)",
		ShowGrid:   true,
		ShowLegend: true,
	}
}

// DefaultProviderColors maps provider names to colors.
var DefaultProviderColors = map[string]string{
	"rule":           "#2E86AB",
	"llm-ollama":     "#A23B72",
	"llm-anthropic":  "#F18F01",
	"llm-openai":     "#C73E1D",
	"llm-kronk":      "#6A994E",
	"llm-fallback":   "#808080",
}

// GenerateParetoPlot creates an SVG Pareto plot from provider summaries.
func GenerateParetoPlot(summaries []providerSummary, config PlotConfig) ([]byte, error) {
	if len(summaries) == 0 {
		return nil, fmt.Errorf("no data to plot")
	}

	// Convert summaries to points
	points := make([]Point, len(summaries))
	for i, s := range summaries {
		color := DefaultProviderColors[s.Provider]
		if color == "" {
			color = "#808080"
		}
		points[i] = Point{
			X:        s.MeanCostUSD,
			Y:        s.AccuracyPct,
			Label:    s.Provider,
			Provider: s.Provider,
			Size:     12,
			Color:    color,
		}
	}

	// Determine data bounds
	xMin, xMax := points[0].X, points[0].X
	yMin, yMax := points[0].Y, points[0].Y
	for _, p := range points {
		if p.X < xMin {
			xMin = p.X
		}
		if p.X > xMax {
			xMax = p.X
		}
		if p.Y < yMin {
			yMin = p.Y
		}
		if p.Y > yMax {
			yMax = p.Y
		}
	}

	// Add padding (10% on each side)
	xPad := (xMax - xMin) * 0.1
	yPad := (yMax - yMin) * 0.1
	if xPad == 0 {
		xPad = xMax * 0.1
	}
	if yPad == 0 {
		yPad = yMax * 0.1
	}
	xMin -= xPad
	xMax += xPad
	yMin -= yPad
	yMax += yPad

	data := PlotData{
		Points: points,
		XMin:   xMin,
		XMax:   xMax,
		YMin:   yMin,
		YMax:   yMax,
		Config: config,
	}

	return renderSVG(data)
}

// renderSVG generates the SVG XML for the Pareto plot.
func renderSVG(data PlotData) ([]byte, error) {
	cfg := data.Config
	w, h := cfg.Width, cfg.Height
	m := cfg.Margin

	plotW := float64(w - m.Left - m.Right)
	plotH := float64(h - m.Top - m.Bottom)

	// SVG root
	var sb strings.Builder
	sb.WriteString(`<?xml version="1.0" encoding="UTF-8"?>` + "\n")
	sb.WriteString(fmt.Sprintf(`<svg width="%d" height="%d" viewBox="0 0 %d %d" xmlns="http://www.w3.org/2000/svg">`+"\n", w, h, w, h))

	// Background
	sb.WriteString(fmt.Sprintf(`  <rect width="%d" height="%d" fill="white"/>`+"\n", w, h))

	// Title
	if cfg.Title != "" {
		sb.WriteString(fmt.Sprintf(`  <text x="%d" y="%d" font-family="Arial, sans-serif" font-size="16" font-weight="bold" text-anchor="middle" fill="#333">%s</text>`+"\n",
			w/2, 30, xmlEscape(cfg.Title)))
	}

	// Y-axis label (rotated)
	if cfg.YLabel != "" {
		sb.WriteString(fmt.Sprintf(`  <text x="20" y="%d" font-family="Arial, sans-serif" font-size="12" text-anchor="middle" fill="#666" transform="rotate(-90, 20, %d)">%s</text>`+"\n",
			h/2, h/2, xmlEscape(cfg.YLabel)))
	}

	// X-axis label
	if cfg.XLabel != "" {
		sb.WriteString(fmt.Sprintf(`  <text x="%d" y="%d" font-family="Arial, sans-serif" font-size="12" text-anchor="middle" fill="#666">%s</text>`+"\n",
			w/2, h-20, xmlEscape(cfg.XLabel)))
	}

	// Plot area transform
	plotX := float64(m.Left)
	plotY := float64(m.Top)

	// Grid and axes
	if cfg.ShowGrid {
		// Horizontal grid lines
		yTicks := 5
		for i := 0; i <= yTicks; i++ {
			y := plotY + plotH - (plotH * float64(i) / float64(yTicks))
			yVal := data.YMin + (data.YMax-data.YMin)*float64(i)/float64(yTicks)
			sb.WriteString(fmt.Sprintf(`  <line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#eee" stroke-width="1"/>`+"\n",
				plotX, y, plotX+plotW, y))
			sb.WriteString(fmt.Sprintf(`  <text x="%.1f" y="%.1f" font-family="Arial, sans-serif" font-size="10" text-anchor="end" fill="#999">%.0f</text>`+"\n",
				plotX-5, y+4, yVal))
		}

		// Vertical grid lines
		xTicks := 5
		for i := 0; i <= xTicks; i++ {
			x := plotX + plotW*float64(i)/float64(xTicks)
			xVal := data.XMin + (data.XMax-data.XMin)*float64(i)/float64(xTicks)
			sb.WriteString(fmt.Sprintf(`  <line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#eee" stroke-width="1"/>`+"\n",
				x, plotY, x, plotY+plotH))
			sb.WriteString(fmt.Sprintf(`  <text x="%.1f" y="%.1f" font-family="Arial, sans-serif" font-size="10" text-anchor="middle" fill="#999">$%.0f</text>`+"\n",
				x, plotY+plotH+20, xVal))
		}
	}

	// Axes
	sb.WriteString(fmt.Sprintf(`  <line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#333" stroke-width="2"/>`+"\n",
		plotX, plotY, plotX, plotY+plotH)) // Y-axis
	sb.WriteString(fmt.Sprintf(`  <line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#333" stroke-width="2"/>`+"\n",
		plotX, plotY+plotH, plotX+plotW, plotY+plotH)) // X-axis

	// Plot points
	for _, p := range data.Points {
		px := plotX + (p.X-data.XMin)/(data.XMax-data.XMin)*plotW
		py := plotY + plotH - (p.Y-data.YMin)/(data.YMax-data.YMin)*plotH

		// Point circle
		sb.WriteString(fmt.Sprintf(`  <circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s" stroke="white" stroke-width="2"/>`+"\n",
			px, py, p.Size, p.Color))

		// Label
		sb.WriteString(fmt.Sprintf(`  <text x="%.1f" y="%.1f" font-family="Arial, sans-serif" font-size="10" font-weight="bold" text-anchor="middle" fill="%s">%s</text>`+"\n",
			px, py-p.Size-5, p.Color, xmlEscape(p.Label)))
	}

	// Pareto frontier line (connect points sorted by cost)
	if len(data.Points) > 1 {
		// Sort by X (cost)
		sorted := make([]Point, len(data.Points))
		copy(sorted, data.Points)
		for i := 0; i < len(sorted)-1; i++ {
			for j := i + 1; j < len(sorted); j++ {
				if sorted[i].X > sorted[j].X {
					sorted[i], sorted[j] = sorted[j], sorted[i]
				}
			}
		}

		sb.WriteString(`  <polyline fill="none" stroke="#FF6B6B" stroke-width="2" stroke-dasharray="5,5" points="`)
		for i, p := range sorted {
			px := plotX + (p.X-data.XMin)/(data.XMax-data.XMin)*plotW
			py := plotY + plotH - (p.Y-data.YMin)/(data.YMax-data.YMin)*plotH
			if i > 0 {
				sb.WriteString(" ")
			}
			sb.WriteString(fmt.Sprintf("%.1f,%.1f", px, py))
		}
		sb.WriteString(`"/>` + "\n")
	}

	// Legend
	if cfg.ShowLegend && len(data.Points) > 0 {
		legendX := float64(w - m.Right + 10)
		legendY := float64(m.Top)
		for i, p := range data.Points {
			y := legendY + float64(i*25)
			sb.WriteString(fmt.Sprintf(`  <circle cx="%.1f" cy="%.1f" r="6" fill="%s"/>`+"\n",
				legendX, y, p.Color))
			sb.WriteString(fmt.Sprintf(`  <text x="%.1f" y="%.1f" font-family="Arial, sans-serif" font-size="11" fill="#333">%s</text>`+"\n",
				legendX+12, y+4, xmlEscape(p.Label)))
		}
	}

	sb.WriteString(`</svg>`)
	return []byte(sb.String()), nil
}

// xmlEscape escapes special XML characters.
func xmlEscape(s string) string {
	s = strings.ReplaceAll(s, "&", "&")
	s = strings.ReplaceAll(s, "<", "<")
	s = strings.ReplaceAll(s, ">", ">")
	s = strings.ReplaceAll(s, `"`, `"`)
	s = strings.ReplaceAll(s, "'", "&apos;")
	return s
}

// ExportParetoPlot exports the Pareto plot to a file.
func ExportParetoPlot(summaries []providerSummary, filepath string, config PlotConfig) error {
	svgData, err := GenerateParetoPlot(summaries, config)
	if err != nil {
		return err
	}
	return os.WriteFile(filepath, svgData, 0o644)
}

// ExportParetoPlotPNG exports the Pareto plot as PNG (requires external tool).
// This is a placeholder - for actual PNG generation, you'd use a library like
// github.com/fogleman/gg or call an external converter.
func ExportParetoPlotPNG(summaries []providerSummary, filepath string, config PlotConfig) error {
	// For now, just export SVG and note that PNG needs external conversion
	svgPath := strings.TrimSuffix(filepath, ".png") + ".svg"
	if err := ExportParetoPlot(summaries, svgPath, config); err != nil {
		return err
	}
	fmt.Fprintf(os.Stderr, "Note: PNG export not implemented directly. SVG saved to %s. Use an external tool (rsvg-convert, inkscape, cairosvg) to convert to PNG.\n", svgPath)
	return nil
}