# Build a terminal UI

This counter displays its state in a terminal and accepts JSON commands over
a pipe. Both modes use the same model, update function, and node tree.

## Add the Tui dependency

Create the project beside your compiler checkout. This guide names that
checkout `el`:

```text
workspace/
  el/
    packages/tui/
  counter/
```

The counter project has this layout:

```text
counter/
  el.toml
  src/
    main.ell
```

Add the following `el.toml`. Dependency paths are relative to the manifest.
Adjust `../el` if your compiler checkout has another name.

```toml
[package]
name = "counter"
namespace = "Counter"
version = "0.1.0"

[deps.tui]
path = "../el/packages/tui"
version = "0.1.0"

[target]
main = "Main"
```

## Write the counter

Save this as `src/main.ell`:

```el
module Main

# Runs a counter on a terminal or JSON input; returns 0 on quit,
# 2 when terminal mode lacks a terminal, or 1 on an I/O failure.
fn main() -> i32 do
	status = if Term.is_tty(0) do
		Tui.App.run_ui(start, update, view_ui, Tui.App.options())
	else
		Tui.App.run_agent(start, update, view_ui, {80, 24})
	end
	Tui.App.exit_code(status)
end

private fn start() -> i64 do
	0
end

private fn update(count: i64, event: Tui.App.Event) -> {:continue, i64} | :quit do
	match event do
		{:key, :up} -> {:continue, count + 1}
		{:key, :esc} -> :quit
		_ -> {:continue, count}
	end
end

private fn view_ui(count: i64) -> Tui.Node.Element do
	Tui.Node.window("Counter", :vertical, [
		Tui.Node.with_actions(Tui.Node.text("count", "count: #{count}"), [
			Tui.Node.action("increment", {:keys, [:up]})
		])
	])
end
```

`start` returns the initial count. `update` handles Up and Esc, and `view_ui`
returns the screen tree. The `increment` action sends the same Up event as
the keyboard. The application chooses agent mode when standard input is not
a terminal.

## Run in a terminal

Check and run the project from its root:

```sh
el check
el run
```

The screen displays `count: 0`. Press Up to increment the count and Esc to quit
with exit status 0. The event loop enters raw mode and the alternate screen,
then restores them when it returns.

Keep the model in `update` and the view free of side effects. Do not write to
standard output from callbacks, because the loop owns the screen.

## Run through a pipe

Send one JSON command per line:

```sh
printf '%s\n' \
  '{"op":"hello"}' \
  '{"op":"invoke","id":"count","action":"increment"}' \
  '{"op":"snapshot"}' \
  '{"op":"quit"}' | el run
```

The program replies once per command. `hello` returns
`{"ok":true,"protocol":1}`. The `invoke` reply contains this outline:

```text
window #root "Counter"
  text #count "count: 1"
actions
  #count increment
```

`snapshot` also includes the tree as JSON. `quit` returns
`{"ok":true,"quit":true}` and exits 0. End of input also ends the session.
Agent mode does not change terminal settings. Reserve standard output for
protocol replies; write diagnostics to standard error.

## Add layout and widgets

Use `Tui.Node.block` for a border, `list` for selectable items, `input` for a
single-line editor, `table` for columns, or `gauge` for progress. Set sizes with
`Tui.Node.with_size`. Constraints are `{:len, n}`, `{:pct, n}`, and `:fill`.
Keep selection, scroll offsets, and `Tui.Input.State` in the model.

For direct grid drawing, use `Tui.App.run` with a view of type
`(Model, Tui.Screen.Grid) -> Tui.Screen.Grid`. The loop diffs each new grid
against its previous frame and writes changed cells. Text helpers count
display columns and preserve wide characters.

The compiler checkout includes complete
[counter](https://github.com/el-lang-org/el/tree/main/examples/tui_counter)
and [todo list](https://github.com/el-lang-org/el/tree/main/examples/tui_todo)
projects. The todo list supports terminal and agent modes, text input, list
selection, and a resizable layout. See the [Tui reference](/packages/tui) for
events, node validation, and protocol commands.

## Terminal cleanup

`Tui.App` restores terminal mode, the alternate screen, and the cursor whenever
its terminal loop returns. `Term.enable_raw` also arms a runtime hook that
restores saved terminal settings on a process-ending runtime failure, normal exit,
SIGINT, SIGTERM, and SIGHUP.

A runtime failure in a callback can still leave the alternate screen active
and the cursor hidden. Run `reset` if the prompt is invisible. Keep expected
failures in model values or return `:quit`; a failure in `main` ends the process.
See [Term](/std/term) for direct raw-mode use.
