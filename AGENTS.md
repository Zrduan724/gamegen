# AI Game Generator Platform

This is an AI-powered game generation platform. When users request a game:

## Configuration

**Default AI Provider**: kimi-coding  
**Default Model**: kimi-k2-thinking

API keys are configured via `.env` file:
- `KIMI_API_KEY` - For Kimi (Moonshot AI)
- `ANTHROPIC_API_KEY` - For Anthropic Claude
- `OPENAI_API_KEY` - For OpenAI
- `GOOGLE_API_KEY` - For Google Gemini

## Process

1. **Understand Requirements**
   - What type of game? (arcade, puzzle, action, etc.)
   - Core mechanics and features
   - Visual style preference
   - Target audience

2. **Plan the Implementation**
   - Game objects and entities
   - Game loop structure
   - Input handling
   - Collision detection
   - Scoring/win conditions

3. **Create the Game**
   - Write complete, working code
   - Use the game-dev skill template
   - Include all necessary features
   - Add polish (effects, sound placeholders)

4. **Test & Iterate**
   - Review the code for errors
   - Ensure all features work
   - Make adjustments as needed

## Output Format

Always create games as `index.html` in the project root.

## Code Quality Standards

- Clean, readable code with comments
- Consistent naming conventions
- Proper error handling
- Efficient algorithms
- Mobile-friendly controls

## Available Tools

You have access to:
- `read` - Read existing files
- `write` - Create new files
- `edit` - Modify existing files
- `bash` - Run commands

Always use these tools to create and modify game files.

## Provider-Specific Notes

### Kimi Coding
- **Base URL**: https://api.kimi.com/coding (专用Coding API)
- **Available Models**:
  - `kimi-k2-thinking` (默认) - 支持text，推理能力强
  - `k2p5` - 支持text+image
- Excellent for complex game logic
- Good at creating polished, complete games
- Supports long context for large codebases (256K)
- **注意**：需要申请 Kimi Coding API 权限，不是标准 Moonshot API

### Anthropic Claude
- Strong reasoning for game design
- Good at explaining code

### OpenAI
- Fast response times
- Good for simple games

### Google Gemini
- Good at understanding visual requirements
- Supports image inputs if needed
