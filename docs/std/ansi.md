# ANSI

`ANSI` returns terminal escape sequences as strings. It does not write output
or detect terminal support. Its prelude root is `ANSI`, not `IO.ANSI`.

Numeric arguments are `i64`. Cursor positions are one-based; colors clamp to
`0..255`. Use [Term.is_tty](/std/term#term-is-tty) to detect a terminal before
writing sequences. The [Tui package](/packages/tui) handles frames and cleanup.

## Functions

### ANSI.reset

```el
ANSI.reset() -> string
```

Returns the escape sequence that clears all colors and styles (`ESC[0m`).
Append it after styled text: `"#{ANSI.red()}x#{ANSI.reset()}"`.

```el
IO.println("#{ANSI.reset()}ready#{ANSI.reset()}")
```

### ANSI.bright

```el
ANSI.bright() -> string
```

Returns the escape sequence for bold/bright text (`ESC[1m`). Undo with
`reset`.

```el
IO.println("#{ANSI.bright()}bright#{ANSI.reset()}")
```

### ANSI.dim

```el
ANSI.dim() -> string
```

Returns the escape sequence for dim text (`ESC[2m`). Undo with `reset`.

```el
IO.println("#{ANSI.dim()}dim#{ANSI.reset()}")
```

### ANSI.black

```el
ANSI.black() -> string
```

Returns the escape sequence selecting black foreground (`ESC[30m`).

```el
IO.println("#{ANSI.black()}black#{ANSI.reset()}")
```

### ANSI.red

```el
ANSI.red() -> string
```

Returns the escape sequence selecting red foreground (`ESC[31m`).

```el
IO.println("#{ANSI.red()}red#{ANSI.reset()}")
```

### ANSI.green

```el
ANSI.green() -> string
```

Returns the escape sequence selecting green foreground (`ESC[32m`).

```el
IO.println("#{ANSI.green()}green#{ANSI.reset()}")
```

### ANSI.yellow

```el
ANSI.yellow() -> string
```

Returns the escape sequence selecting yellow foreground (`ESC[33m`).

```el
IO.println("#{ANSI.yellow()}yellow#{ANSI.reset()}")
```

### ANSI.blue

```el
ANSI.blue() -> string
```

Returns the escape sequence selecting blue foreground (`ESC[34m`).

```el
IO.println("#{ANSI.blue()}blue#{ANSI.reset()}")
```

### ANSI.magenta

```el
ANSI.magenta() -> string
```

Returns the escape sequence selecting magenta foreground (`ESC[35m`).

```el
IO.println("#{ANSI.magenta()}magenta#{ANSI.reset()}")
```

### ANSI.cyan

```el
ANSI.cyan() -> string
```

Returns the escape sequence selecting cyan foreground (`ESC[36m`).

```el
IO.println("#{ANSI.cyan()}cyan#{ANSI.reset()}")
```

### ANSI.white

```el
ANSI.white() -> string
```

Returns the escape sequence selecting white foreground (`ESC[37m`).

```el
IO.println("#{ANSI.white()}white#{ANSI.reset()}")
```

### ANSI.italic

```el
ANSI.italic() -> string
```

Returns the escape sequence for italic text (`ESC[3m`). Undo with `reset`.

```el
_sequence = ANSI.italic()
```

### ANSI.underline

```el
ANSI.underline() -> string
```

Returns the escape sequence for underlined text (`ESC[4m`). Undo with `reset`.

```el
_sequence = ANSI.underline()
```

### ANSI.reverse

```el
ANSI.reverse() -> string
```

Returns the escape sequence for reverse-video (foreground and background
swapped) text (`ESC[7m`). Undo with `reset`.

```el
_sequence = ANSI.reverse()
```

### ANSI.strike

```el
ANSI.strike() -> string
```

Returns the escape sequence for struck-through text (`ESC[9m`). Undo with
`reset`.

```el
_sequence = ANSI.strike()
```

### ANSI.bright_black

```el
ANSI.bright_black() -> string
```

Returns the escape sequence selecting black bright foreground (`ESC[90m`).

```el
_sequence = ANSI.bright_black()
```

### ANSI.bright_red

```el
ANSI.bright_red() -> string
```

Returns the escape sequence selecting red bright foreground (`ESC[91m`).

```el
_sequence = ANSI.bright_red()
```

### ANSI.bright_green

```el
ANSI.bright_green() -> string
```

Returns the escape sequence selecting green bright foreground (`ESC[92m`).

```el
_sequence = ANSI.bright_green()
```

### ANSI.bright_yellow

```el
ANSI.bright_yellow() -> string
```

Returns the escape sequence selecting yellow bright foreground (`ESC[93m`).

```el
_sequence = ANSI.bright_yellow()
```

### ANSI.bright_blue

```el
ANSI.bright_blue() -> string
```

Returns the escape sequence selecting blue bright foreground (`ESC[94m`).

```el
_sequence = ANSI.bright_blue()
```

### ANSI.bright_magenta

```el
ANSI.bright_magenta() -> string
```

Returns the escape sequence selecting magenta bright foreground (`ESC[95m`).

```el
_sequence = ANSI.bright_magenta()
```

### ANSI.bright_cyan

```el
ANSI.bright_cyan() -> string
```

Returns the escape sequence selecting cyan bright foreground (`ESC[96m`).

```el
_sequence = ANSI.bright_cyan()
```

### ANSI.bright_white

```el
ANSI.bright_white() -> string
```

Returns the escape sequence selecting white bright foreground (`ESC[97m`).

```el
_sequence = ANSI.bright_white()
```

### ANSI.bg_black

```el
ANSI.bg_black() -> string
```

Returns the escape sequence selecting black background (`ESC[40m`).

```el
_sequence = ANSI.bg_black()
```

### ANSI.bg_red

```el
ANSI.bg_red() -> string
```

Returns the escape sequence selecting red background (`ESC[41m`).

```el
_sequence = ANSI.bg_red()
```

### ANSI.bg_green

```el
ANSI.bg_green() -> string
```

Returns the escape sequence selecting green background (`ESC[42m`).

```el
_sequence = ANSI.bg_green()
```

### ANSI.bg_yellow

```el
ANSI.bg_yellow() -> string
```

Returns the escape sequence selecting yellow background (`ESC[43m`).

```el
_sequence = ANSI.bg_yellow()
```

### ANSI.bg_blue

```el
ANSI.bg_blue() -> string
```

Returns the escape sequence selecting blue background (`ESC[44m`).

```el
_sequence = ANSI.bg_blue()
```

### ANSI.bg_magenta

```el
ANSI.bg_magenta() -> string
```

Returns the escape sequence selecting magenta background (`ESC[45m`).

```el
_sequence = ANSI.bg_magenta()
```

### ANSI.bg_cyan

```el
ANSI.bg_cyan() -> string
```

Returns the escape sequence selecting cyan background (`ESC[46m`).

```el
_sequence = ANSI.bg_cyan()
```

### ANSI.bg_white

```el
ANSI.bg_white() -> string
```

Returns the escape sequence selecting white background (`ESC[47m`).

```el
_sequence = ANSI.bg_white()
```

### ANSI.bg_bright_black

```el
ANSI.bg_bright_black() -> string
```

Returns the escape sequence selecting black bright background (`ESC[100m`).

```el
_sequence = ANSI.bg_bright_black()
```

### ANSI.bg_bright_red

```el
ANSI.bg_bright_red() -> string
```

Returns the escape sequence selecting red bright background (`ESC[101m`).

```el
_sequence = ANSI.bg_bright_red()
```

### ANSI.bg_bright_green

```el
ANSI.bg_bright_green() -> string
```

Returns the escape sequence selecting green bright background (`ESC[102m`).

```el
_sequence = ANSI.bg_bright_green()
```

### ANSI.bg_bright_yellow

```el
ANSI.bg_bright_yellow() -> string
```

Returns the escape sequence selecting yellow bright background (`ESC[103m`).

```el
_sequence = ANSI.bg_bright_yellow()
```

### ANSI.bg_bright_blue

```el
ANSI.bg_bright_blue() -> string
```

Returns the escape sequence selecting blue bright background (`ESC[104m`).

```el
_sequence = ANSI.bg_bright_blue()
```

### ANSI.bg_bright_magenta

```el
ANSI.bg_bright_magenta() -> string
```

Returns the escape sequence selecting magenta bright background (`ESC[105m`).

```el
_sequence = ANSI.bg_bright_magenta()
```

### ANSI.bg_bright_cyan

```el
ANSI.bg_bright_cyan() -> string
```

Returns the escape sequence selecting cyan bright background (`ESC[106m`).

```el
_sequence = ANSI.bg_bright_cyan()
```

### ANSI.bg_bright_white

```el
ANSI.bg_bright_white() -> string
```

Returns the escape sequence selecting white bright background (`ESC[107m`).

```el
_sequence = ANSI.bg_bright_white()
```

### ANSI.color256

```el
ANSI.color256(n: i64) -> string
```

Returns the escape sequence selecting foreground color `n` of the 256-color
palette (`ESC[38;5;{n}m`). 0-7 are the standard colors, 8-15 the bright ones,
16-231 a 6x6x6 color cube, and 232-255 a gray ramp. `n` is clamped into
0..255.

```el
_sequence = ANSI.color256(208)
```

### ANSI.bg_color256

```el
ANSI.bg_color256(n: i64) -> string
```

Returns the escape sequence selecting background color `n` of the 256-color
palette (`ESC[48;5;{n}m`). 0-7 are the standard colors, 8-15 the bright ones,
16-231 a 6x6x6 color cube, and 232-255 a gray ramp. `n` is clamped into
0..255.

```el
_sequence = ANSI.bg_color256(208)
```

### ANSI.rgb

```el
ANSI.rgb(r: i64, g: i64, b: i64) -> string
```

Returns the escape sequence selecting a foreground true color
(`ESC[38;2;{r};{g};{b}m`). Each component is clamped into 0..255.

```el
_sequence = ANSI.rgb(255, 128, 0)
```

### ANSI.bg_rgb

```el
ANSI.bg_rgb(r: i64, g: i64, b: i64) -> string
```

Returns the escape sequence selecting a background true color
(`ESC[48;2;{r};{g};{b}m`). Each component is clamped into 0..255.

```el
_sequence = ANSI.bg_rgb(255, 128, 0)
```

### ANSI.cursor_to

```el
ANSI.cursor_to(row: i64, col: i64) -> string
```

Returns the escape sequence moving the cursor to `row` and `col`, both
1-based with the top-left cell at (1, 1) (`ESC[{row};{col}H`). Values below 1
are clamped to 1; values past the screen edge are clamped by the terminal.

```el
_sequence = ANSI.cursor_to(2, 5)
```

### ANSI.cursor_up

```el
ANSI.cursor_up(n: i64) -> string
```

Returns the escape sequence moving the cursor `n` cells up (`ESC[{n}A`).
Returns "" when `n` < 1. The terminal stops at the screen edge; it does not
wrap or scroll.

```el
_sequence = ANSI.cursor_up(3)
```

### ANSI.cursor_down

```el
ANSI.cursor_down(n: i64) -> string
```

Returns the escape sequence moving the cursor `n` cells down (`ESC[{n}B`).
Returns "" when `n` < 1. The terminal stops at the screen edge; it does not
wrap or scroll.

```el
_sequence = ANSI.cursor_down(3)
```

### ANSI.cursor_forward

```el
ANSI.cursor_forward(n: i64) -> string
```

Returns the escape sequence moving the cursor `n` cells right (`ESC[{n}C`).
Returns "" when `n` < 1. The terminal stops at the screen edge; it does not
wrap or scroll.

```el
_sequence = ANSI.cursor_forward(3)
```

### ANSI.cursor_back

```el
ANSI.cursor_back(n: i64) -> string
```

Returns the escape sequence moving the cursor `n` cells left (`ESC[{n}D`).
Returns "" when `n` < 1. The terminal stops at the screen edge; it does not
wrap or scroll.

```el
_sequence = ANSI.cursor_back(3)
```

### ANSI.hide_cursor

```el
ANSI.hide_cursor() -> string
```

Returns the escape sequence that hides the cursor (`ESC[?25l`).

```el
_sequence = ANSI.hide_cursor()
```

### ANSI.show_cursor

```el
ANSI.show_cursor() -> string
```

Returns the escape sequence that shows the cursor (`ESC[?25h`).

```el
_sequence = ANSI.show_cursor()
```

### ANSI.save_cursor

```el
ANSI.save_cursor() -> string
```

Returns the escape sequence that saves the cursor position (DEC; one slot)
(`ESC 7`).

```el
_sequence = ANSI.save_cursor()
```

### ANSI.restore_cursor

```el
ANSI.restore_cursor() -> string
```

Returns the escape sequence that restores the position saved by `save_cursor`
(`ESC 8`).

```el
_sequence = ANSI.restore_cursor()
```

### ANSI.clear_screen

```el
ANSI.clear_screen() -> string
```

Returns the escape sequence that erases the whole screen and moves the cursor
to the top-left corner (`ESC[2J ESC[H`).

```el
_sequence = ANSI.clear_screen()
```

### ANSI.clear_line

```el
ANSI.clear_line() -> string
```

Returns the escape sequence that erases the whole current line; the cursor
column does not move (`ESC[2K`).

```el
_sequence = ANSI.clear_line()
```

### ANSI.enter_alt_screen

```el
ANSI.enter_alt_screen() -> string
```

Returns the escape sequence that switches to the alternate screen buffer
(1049), saving the cursor (`ESC[?1049h`).

```el
_sequence = ANSI.enter_alt_screen()
```

### ANSI.leave_alt_screen

```el
ANSI.leave_alt_screen() -> string
```

Returns the escape sequence that switches back to the main screen buffer
(1049), restoring the cursor (`ESC[?1049l`).

```el
_sequence = ANSI.leave_alt_screen()
```

### ANSI.bracketed_paste_on

```el
ANSI.bracketed_paste_on() -> string
```

Returns the escape sequence that enables bracketed paste (2004): pasted text
arrives between `ESC[200~` and `ESC[201~` (`ESC[?2004h`).

```el
_sequence = ANSI.bracketed_paste_on()
```

### ANSI.bracketed_paste_off

```el
ANSI.bracketed_paste_off() -> string
```

Returns the escape sequence that disables bracketed paste (2004)
(`ESC[?2004l`).

```el
_sequence = ANSI.bracketed_paste_off()
```

### ANSI.mouse_on

```el
ANSI.mouse_on() -> string
```

Returns the escape sequence that enables mouse button reporting (1000) in SGR
encoding (1006) (`ESC[?1000h ESC[?1006h`).

```el
_sequence = ANSI.mouse_on()
```

### ANSI.mouse_off

```el
ANSI.mouse_off() -> string
```

Returns the escape sequence that disables mouse reporting (1006 then 1000)
(`ESC[?1006l ESC[?1000l`).

```el
_sequence = ANSI.mouse_off()
```

### ANSI.focus_on

```el
ANSI.focus_on() -> string
```

Returns the escape sequence that enables focus in/out reporting (1004):
`ESC[I` and `ESC[O` (`ESC[?1004h`).

```el
_sequence = ANSI.focus_on()
```

### ANSI.focus_off

```el
ANSI.focus_off() -> string
```

Returns the escape sequence that disables focus reporting (1004)
(`ESC[?1004l`).

```el
_sequence = ANSI.focus_off()
```

### ANSI.sync_begin

```el
ANSI.sync_begin() -> string
```

Returns the escape sequence that begins a synchronized update (2026): the
terminal holds drawing until `sync_end` (`ESC[?2026h`).

```el
_sequence = ANSI.sync_begin()
```

### ANSI.sync_end

```el
ANSI.sync_end() -> string
```

Returns the escape sequence that ends a synchronized update (2026)
(`ESC[?2026l`).

```el
_sequence = ANSI.sync_end()
```

### ANSI.set_title

```el
ANSI.set_title(text: string) -> string
```

Returns the escape sequence setting the terminal window title to `text`
(`ESC]0;{text}BEL`). ESC and BEL characters in `text` are removed so the
text cannot end the sequence early.

```el
_sequence = ANSI.set_title("editor")
```
