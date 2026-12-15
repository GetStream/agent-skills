# Installing the Stream MCP server

Stream's MCP server is hosted at `https://mcp.getstream.io/mcp`. There is nothing to clone, build or run, and no API key goes in the config.

1. Add this entry to `cline_mcp_settings.json`:

   ```json
   {
     "mcpServers": {
       "getstream": {
         "type": "streamableHttp",
         "url": "https://mcp.getstream.io/mcp"
       }
     }
   }
   ```

2. The server signs in with OAuth. When Cline connects, it opens a browser window: sign in with a Stream account (sign up free at https://getstream.io/try-for-free/).

3. Check the connection: ask "list my Stream apps". The agent calls `list_apps` and lists the apps in the account.
