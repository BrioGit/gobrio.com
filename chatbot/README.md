# BRIO site chat

A chat bubble for gobrio.com that answers visitor questions from the site's own content using Claude. When a visitor wants to talk to someone, it collects their contact details and passes them to the team.

## How it works

- **Content.** Once a day, WP-Cron reads `llms.txt` and fetches the markdown version of every page it lists (about 110 pages). Images, JSON-LD, and the shared contact form are stripped out, which leaves roughly 134k tokens. The bot gets the whole site on every question, so no search index is needed. The text only changes when a page changes, so Claude's prompt cache stays warm.
- **Answers.** `POST /wp-json/brio-chat/v1/message` calls the Claude API (`claude-opus-5-5`, low effort, cached site content) and keeps each conversation server-side for 2 hours. Answers link to the relevant pages.
- **Leads.** When a visitor agrees to be contacted, Claude calls the `capture_lead` tool (first and last name, email, company, interest, summary). The snippet fires the `brio_chat_lead` action. If nothing is hooked to it, the lead is emailed to the address in settings.
- **Log.** Questions and answers go to a `wp_brio_chat_log` table. Emails and phone numbers are scrubbed, and messages that carried contact details are withheld. Rows are deleted after 90 days.
- **Limits.** 30 messages per visitor per hour, 1,000 per day site-wide, 25 turns per conversation, and 1,500 characters per message. Requests from other sites are refused, and a honeypot field catches bots. All of these can be changed under Tools > BRIO chat.

## Files

| File | What it is |
|---|---|
| `src/brio-chat.php` | The snippet: knowledge base, REST endpoint, Claude call, leads, log, and admin page |
| `src/brio-chat.css`, `src/brio-chat.js` | The widget (no dependencies), inlined into the snippet at build time |
| `build.mjs` | `node chatbot/build.mjs` writes `dist/brio-chat-snippet.php` |
| `dist/brio-chat-snippet.php` | Paste this into Code Snippets |
| `preview/server.mjs` | Local widget preview with canned replies: `node chatbot/preview/server.mjs`, then open http://localhost:5179 |

## Setup

1. **API key.** Create a Claude API key in the Claude Console for BRIO's organization. Set a monthly spend limit on it. Add it to `wp-config.php` so it never sits in the database:
   ```php
   define('BRIO_CHAT_ANTHROPIC_KEY', 'sk-ant-...');
   ```
2. **Snippet.** In Code Snippets, add a new PHP snippet named "BRIO: site chat", paste `dist/brio-chat-snippet.php`, set it to run everywhere, and activate it.
3. **Build the knowledge base.** Open Tools > BRIO chat, which also creates the log table. Click **Rebuild knowledge base now** and wait a few minutes until the status shows about 110 pages.
4. **Test privately.** While the mode is Off, a logged-in admin can open any page with `?brio_chat=1` to try the chat.
5. **Pilot.** Set the mode to "Pilot pages only", enter a page ID (for example 18 for Legal Tech), and purge the host page cache for that page.
6. **Go live.** Set the mode to "Every page" and purge the host cache.

## Connecting leads to Salesforce

Snippet 5 already routes form leads to Salesforce. To send chat leads the same way, hook the action from snippet 5 or a small new snippet:

```php
add_action('brio_chat_lead', function ($lead) {
    // $lead: first_name, last_name, email, company, interest, summary, page_url, source ('Website chat')
    // Call the same Salesforce lead function snippet 5 uses.
});
```

Until something is hooked, leads are emailed to the lead address in settings (default info@gobrio.com).

## Cost

These figures use list prices for `claude-opus-5-5`, with about 135k tokens of cached site content:
- About **$0.03 to $0.04 per visitor message**: cache reads plus a short answer.
- About **$1 for the first message after an hour with no chats**: that message rewrites the one-hour cache.

To switch models, add `define('BRIO_CHAT_MODEL', 'claude-sonnet-5-5');` or `'claude-haiku-5-5'` to `wp-config.php`. A cheaper model cuts the cost a lot, but test answer quality before switching.

## Changing the bot

Edit `brio_chat_instructions()` in `src/brio-chat.php` for tone and rules, and edit the widget files for the look. Run the build again and paste the new snippet. Changing the instructions resets the prompt cache once.
