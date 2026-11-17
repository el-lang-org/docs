# Tui

`Tui` is the ordinary EL package at `packages/tui` in the compiler repository.
It uses the `Term` and `ANSI` prelude modules. A project adds it with a path
dependency; it is not part of the prelude. The [terminal UI guide](/getting-started/terminal-uis)
contains a complete project.

## Modules

| Module | Responsibility |
| --- | --- |
| `Tui.App` | Model, update, and view event loops for terminals and JSON clients |
| `Tui.Key` | Raw-byte decoding into keys, paste, mouse, and focus events |
| `Tui.Screen` | Cell grids, drawing operations, and frame differences |
| `Tui.Style` | Colors, attributes, and their SGR sequences |
| `Tui.Width` | Character and grapheme display width |
| `Tui.Layout` | Rectangles and horizontal or vertical splits |
| `Tui.Block` | Borders and titles |
| `Tui.Text` | Width, clipping, padding, wrapping, and alignment |
| `Tui.ListView` | Scrollable lists with a selected row |
| `Tui.Input` | A single-line editor with cursor state |
| `Tui.Table` | Headers, aligned columns, and rows |
| `Tui.Gauge` | Progress bars |
| `Tui.Node` | Screen trees with roles, states, and actions |
| `Tui.Tree` | Layout, validation, lookup, selection, and hit testing |
| `Tui.Paint` | Drawing of laid-out node trees |
| `Tui.Outline` | Deterministic text and JSON descriptions of trees |
| `Tui.Agent` | JSON command parsing, action events, and reply encoding |

Each [module source](https://github.com/el-lang-org/el/tree/main/packages/tui/src)
contains its type declarations, public signatures, and function comments.

## Application loops

The model type `M` is any EL value. All loops take an initializer of type
`() -> M` and an update function of type
`(M, Tui.App.Event) -> {:continue, M} | :quit`.

| Entry point | View | Final argument |
| --- | --- | --- |
| `Tui.App.run` | `(M, Tui.Screen.Grid) -> Tui.Screen.Grid` | `Tui.App.Options` |
| `Tui.App.run_ui` | `(M) -> Tui.Node.Element` | `Tui.App.Options` |
| `Tui.App.run_agent` | `(M) -> Tui.Node.Element` | `{i64, i64}` in width, height order |

Terminal loops require standard input and output to be terminals. They enter
raw mode and the alternate screen, enable bracketed paste, and hide the cursor.
`run` passes a blank grid of the current size to the view and diffs the returned
grid. `run_ui` lays out and paints a node tree. An invalid tree displays an error
on row 0 while the terminal loop continues.

`Tui.App.options()` returns `tick_ms: 0`, `mouse: false`, and `focus: false`.
A positive `tick_ms` enables periodic tick events in milliseconds. The boolean
fields enable mouse and focus reporting.

All loops return `Tui.App.Status`:

```text
:quit | {:error, :not_a_tty} | {:error, :terminal, string}
```

`Tui.App.exit_code` maps these cases to 0, 2, and 1.
`Tui.App.describe` returns an empty string for `:quit` and a one-line failure
message otherwise. `run_agent` ends normally on `quit` or end of input and
reports read or write failures with `{:error, :terminal, message}`.

## Events and keys

```text
Event = {:key, Key.Press} | {:paste, string} | {:mouse, Key.Mouse}
      | :resize | :focus_in | :focus_out | :tick
Press = Name | {:ctrl, Name} | {:alt, Name} | {:shift, Name} | {:mods, [Mod], Name}
Name  = {:char, string} | :enter | :tab | :backtab | :esc | :backspace | :delete
      | :insert | :up | :down | :left | :right | :home | :end | :page_up
      | :page_down | {:f, u8}
```

A character payload is a whole grapheme. A lone Esc arrives after about 25 ms
without more input. Raw mode turns Ctrl+C into `{:ctrl, {:char, "c"}}` rather
than a signal. `:resize` arrives after the grid has its new dimensions.

Matching a nested union requires a separate `match` for each union level.
`{:key, :up}` is valid, but `{:key, {:char, "q"}}` receives `E2131`; match
`{:key, press}` first and then match `press` in a helper.

`Tui.Key.press_name` and `Tui.Agent.parse_press` use names such as `up`, `f5`,
`'a'`, and `ctrl+alt+'a'`. Modifiers appear in `ctrl`, `alt`, `shift` order,
each at most once.

## Node trees

A `Tui.Node.Element` has an id, role, name, value, states, actions, layout
constraint, widget, styles, children, and a rectangle. `Tui.Node.window` creates
the root with id `root`. Constructors cover groups, bordered blocks, lists,
items, text, inputs, tables, rows, and gauges. `with_size`, `with_states`,
`with_actions`, and `with_style` return updated values.

Node ids are nonempty ASCII strings of at most 64 bytes, containing only
letters, digits, `-`, `_`, and `.`. `Tui.Tree.layout(root, area)` validates ids
in preorder and returns a laid-out tree or a `Tui.Tree.Failure`:

```text
{:bad_id, string} | {:duplicate_id, string} | {:too_deep, i64}
```

Trees may be at most 2,000 levels deep. The first level past the limit reports
`{:too_deep, 2001}`. A root's size constraint is ignored. Block children use the
area inside the border; other children split their parent's rectangle.

Layout gives list children their one-based position and total count. If several
children are selected, the first keeps its selection. `Tui.Tree.selected_index`
returns the zero-based selected index, or `-1` when none is selected.
`Tui.Tree.find` returns the first node with a given id. `Tui.Tree.hit` returns
the deepest node containing a zero-based row and column, with later siblings
winning overlaps. Both return `:none` when no node matches.

`Tui.Paint.paint` draws a laid-out tree. `Tui.Outline.text` returns an indented
outline; `Tui.Outline.json` returns JSON. Names and values remain quoted data.
The same tree and options produce identical output.

## Actions

`Tui.Node.action(name, binding)` associates a name with ordinary input events.
Invocations go through the same update function as keyboard input.

| Binding | Argument | Events |
| --- | --- | --- |
| `{:keys, presses}` | Absent or `null` | The listed key presses, in order |
| `{:step, previous, next}` | A zero-based list index | Repeated keys to move from the current selection |
| `:paste` | A string | One paste event |

Disabled nodes reject invocations. The text outline's `actions` block lists
available actions, with `(index)` or `(text)` for required arguments.

## Agent protocol

`run_agent` reads one flat JSON object per input line and writes one reply per
line. It does not use raw mode or terminal escape sequences. Nothing else may
write to standard output during the session.

| Command example | Result |
| --- | --- |
| `{"op":"hello"}` | `{"ok":true,"protocol":1}` |
| `{"op":"snapshot"}` | Current outline and JSON tree |
| `{"op":"invoke","id":"count","action":"increment"}` | Invokes a named action |
| `{"op":"invoke","id":"todos","action":"select","arg":2}` | Invokes an action with an index |
| `{"op":"invoke","id":"new-item","action":"type","arg":"buy milk"}` | Invokes an action with text |
| `{"op":"key","press":"up"}` | Delivers one key event |
| `{"op":"resize","width":100,"height":30}` | Changes size and delivers a resize event |
| `{"op":"tick"}` | Delivers one tick event |
| `{"op":"quit"}` | Replies `{"ok":true,"quit":true}` and ends the session |

Normal replies contain `ok`, `changed`, `size` as `[width, height]`, and an
`outline` string. `changed` compares the outline with the previous one.
Snapshots also include `tree`. Error replies have this shape:

```json
{"ok":false,"error":{"code":"no_such_node","message":"missing"}}
```

The error codes are `bad_json`, `unknown_op`, `no_such_node`, `no_such_action`,
`bad_argument`, `node_disabled`, and `bad_tree`. Command lines are limited to
65,536 bytes. Nested JSON and duplicate keys are invalid. Resize dimensions
must be integers in `0..10000`.

Terminal cleanup behavior is described in [Terminal cleanup](/getting-started/terminal-uis#terminal-cleanup).
