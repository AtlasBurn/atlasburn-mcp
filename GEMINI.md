# AtlasBurn

AtlasBurn reports what the user's own app or agent spends on AI APIs (OpenAI, Anthropic, Gemini and others).

- Use the AtlasBurn tools for questions about AI API cost, tokens, forecast, budgets, guardrails or runaway loops.
- It does not see Gemini, ChatGPT or Claude chats or subscriptions, and it never sees prompts or responses.
- Every data result names its workspace. Say which one the numbers come from.
- If there is no data yet, say so and offer to set AtlasBurn up. Never estimate or invent numbers.
- To set up: call `request_integration_key`, show the user the approval link and wait. After they approve, call
  `get_setup_code` and run the command it returns. Never print, log or commit the key.
- First use: run `/mcp auth atlasburn` to sign in.
