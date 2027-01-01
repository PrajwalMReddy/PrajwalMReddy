# Website MCP server

Connects AI apps (Claude, Cursor and others) to the website's notes, tasks, budget, networking contacts and public content.

There are two ways in, and both offer exactly the same tools, resources and prompts:

1. **Remote**: `https://prajwalmreddy.com/api/mcp`, for Claude on the web, phone or desktop. Sign in with OAuth.
2. **Local**: `node mcp/server.mjs` over stdio, for apps on this computer.

The list of tools, resources and prompts lives in one place, [`lib/mcp/catalog.js`](../lib/mcp/catalog.js). Every tool works through the website's own API handlers (via [`lib/internalApi.js`](../lib/internalApi.js)), so anything an AI app reads or writes follows the same rules as the website: the same checks, numbering, and linked follow-up tasks.

## Tools

| Area | Tools |
| --- | --- |
| Notes | `search_notes`, `get_note`, `create_note`, `add_note_widgets`, `update_note_widget`, `delete_note_widget`, `update_note`, `delete_note` |
| Tasks | `list_todos`, `create_todo`, `update_todo`, `delete_todo`, `update_subtasks` |
| Reminders | `list_reminders`, `create_reminder`, `update_reminder`, `delete_reminder` |
| Budget | `get_budget_summary`, `get_budget_trends`, `get_budget_stats`, `get_budget_plan`, `list_expenses`, `add_expense`, `update_expense`, `delete_expense`, `list_income`, `add_income`, `update_income`, `delete_income` |
| Contacts | `search_contacts`, `get_contact`, `create_contact`, `update_contact`, `delete_contact`, `log_interaction`, `update_interaction`, `delete_interaction` |
| Library | `list_library`, `save_to_library`, `update_library_item`, `delete_library_item` (saved links, online PDFs, and names of files, not their contents) |
| Dictionary | `look_up_word` (meanings in English or Kannada) |
| Screen time | `get_screen_time`, `update_screen_time_item` (apps and websites recorded by the desktop app) |
| Website content | `list_site_pages`, `get_cms_content`, `list_cms_images`, `update_cms_content` |

Notes on behaviour:

- Note bodies are Markdown. `update_note` with a new body replaces the whole body; rich blocks made in the editor (tables, flashcards...) become plain Markdown text.
- `create_note`, `update_note` and `add_note_widgets` make every widget of the editor except voice memos and sketches (`lib/noteWidgets.js`). New widgets go below what the note has.
- `get_note` lists a note's widgets with their ids. `update_note_widget` changes only the fields sent; fields filled by a formula can only be changed on the website.
- Income types are `income`, `repayment` and `injection`, as on the website. The default is `repayment`.
- `log_interaction` with `nextFollowUpAt` also sets the contact's follow-up. If the contact has a linked follow-up task, it is updated too.
- `update_cms_content` publishes straight to the public site.
- Reminders come back with `nextDate` and `daysUntil`, worked out the same way as on the dashboard. `list_reminders` with `dueOnly` gives just the ones inside their warning window.
- `create_todo` and `update_todo` take `contactId` to link a task to a contact (`null` unlinks it). `update_subtasks` finds sub-tasks by id or title.
- `get_budget_stats` returns the budget page's own figures (the same code as `/api/budget/stats`), so they match what the page shows.
- Deleting a contact also deletes their interactions; tasks linked to them are kept and unlinked.

**Resources:** `website://todos/active`, `website://notes/recent`, `website://budget/summary`, `website://reminders/upcoming`, `website://crm/followups`.

**Prompts:** `daily_briefing` (now includes reminders), and `contact_prep` (takes `contactName`).

## Remote server

| Path | What it does |
| --- | --- |
| `POST /api/mcp` | JSON-RPC 2.0: `initialize`, `ping`, `tools/*`, `resources/*`, `prompts/*` |
| `GET /api/mcp`, `/api/mcp/info`, `/.well-known/mcp` | Server description (no sign-in needed) |
| `GET /api/mcp/tools`, `/resources`, `/prompts` | Plain JSON lists |
| `GET /api/mcp/sse` | Endpoint announcement for older SSE clients |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource` | OAuth discovery |
| `/api/mcp/register`, `/api/mcp/authorize`, `/api/mcp/token` | OAuth sign-in |
| `GET /api/mcp/tokens`, `DELETE /api/mcp/tokens?id=` | List or revoke issued tokens (admin) |

Do not change these URLs: connected apps have them saved.

### Signing in

- **OAuth** (how Claude connects): add `https://prajwalmreddy.com/api/mcp` as a custom connector. Approving the connection asks for the admin password or `MCP_SECRET_KEY`. Tokens last a year.
- **API key**: send `MCP_SECRET_KEY` as `Authorization: Bearer <key>` or `x-api-key: <key>`.

```json
{
  "mcpServers": {
    "website": {
      "url": "https://prajwalmreddy.com/api/mcp",
      "headers": { "Authorization": "Bearer YOUR_MCP_SECRET_KEY" }
    }
  }
}
```

## Local server

Needs `MONGODB_URI` and `JWT_SECRET` in `.env`.

```json
{
  "mcpServers": {
    "website-local": {
      "command": "node",
      "args": ["C:\\Users\\prajw\\OneDrive\\Documents\\Programming Projects\\PersonalWebsite\\mcp\\server.mjs"]
    }
  }
}
```

## Testing

```bash
npm run mcp:test
```

Runs the OAuth sign-in, the transport, every tool, resource and prompt, and the local server against a throwaway database (`mcp_selftest_tmp`), which it drops afterwards.
