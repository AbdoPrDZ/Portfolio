# LocalMind

A local AI agent framework with persistent memory and extensible tools.

| | |
|---|---|
| Field | Artificial intelligence |
| Repository | https://github.com/AbdoPrDZ/LocalMind (public, no licence detected) |
| Created / last push | 2026-09 / 2026-11-27 |
| Stack | Python 3.11+, llama-cpp-python (Qwen3 GGUF), SQLAlchemy, SQLite, Gemini and OpenAI-compatible APIs |
| Publish | yes |
| Source | README, 2026-12-22 and 23; CV-C, CV-D |

## State

The command-line interface is done. Web, API and desktop interfaces are planned, not built.

## How it works

- One shared core, many front-ends: interface, chat service, agent, model backend, tools, database.
- The model backend is interchangeable: a local model running on the CPU, or an online provider.
- **Global memory** across conversations: a small snapshot goes into each prompt, and the agent searches for more.
- **Guarded tools**: files stay inside allowed folders, and shell commands are off by default and need approval.
- Token use and estimated cost are tracked per chat.

## Details from the README (read again on 2026-12-23)

- **What goes to the model:** the summary of the chat, not its full history, and a small snapshot of the global memory. It
  can search further with tools (`search_global_memory`, `search_chat_history`), and save something with `save_memory`.
- **Files:** `read_file`, `write_file`, `list_dir`, only in the folders in `ALLOWED_PLACES`. Each call names a place and is
  checked.
- **Shell:** `run_command` is off until somebody turns it on in the settings. Then the model describes each command, and the
  person confirms or cancels it in the terminal.
- **Other tools:** web search and reading pages, date and time, asking the person a question (`ask_user`), notes.
- **Findings are kept:** a read file or a found page becomes a fact in the memory, which can be turned off.
- **Costs:** tokens and an estimated price are counted for each chat. A local run is counted, but free.
- **Models:** a local Qwen3 model without internet, Gemini, services that speak the interface of OpenAI, and one without a
  key. The loop that calls tools stays the same for all of them.

## Technical decisions worth explaining

1. Sending selected context instead of the full history.
2. Making the model ask before anything risky.
3. Generating create, read, update and delete tools from the data models.

## Exhibition

- Centrepiece: a walk-through of one request: prompt, memory lookup, tool call, approval gate, answer. The run is a
  recorded trace, labelled as recorded.
- Media available: none. A terminal recording is needed.
