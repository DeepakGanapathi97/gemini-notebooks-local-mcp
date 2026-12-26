---
name: notebook-create
description: Create an empty Gemini (NotebookLM) notebook
argument-hint: "<title>"
disable-model-invocation: true
allowed-tools: mcp__gemini-notebooks-local__create_notebook
---
Title for the new notebook: $ARGUMENTS

If the title is empty, ask for one and stop. Otherwise call `create_notebook` from the `gemini-notebooks-local` MCP server once, using the title exactly as typed, without any quotation marks around it. Give the title and link. If the result has a warning, the notebook already exists: explain the warning and do not create it again.
