import type { Skill } from "./schema.ts";

type Group = Skill["group"];
const group = (name: Group, skills: Record<string, string[]>): Skill[] =>
  Object.entries(skills).map(([skill, evidence]) => ({ name: skill, group: name, evidence }));

/**
 * Each skill with the projects that prove it. A limited project is never named as evidence, because
 * that would tell which technology it uses.
 */
export const skills: Skill[] = [
  ...group("Languages", {
    Python: ["j-erp", "localmind", "darija-llm-lab", "codesecretary"],
    "TypeScript and JavaScript": ["otacenter", "j-erp", "7isab", "realtime-packages"],
    PHP: ["otacenter", "stock-management", "7isab"],
    Dart: ["realtime-packages", "beda3a"],
    Kotlin: ["otacenter", "ussd-command"],
    Rust: ["codesecretary"],
    "C and C++": ["pusher-client-cpp", "autonomous-car", "alx"],
    Lua: [],
    Java: [],
  }),
  ...group("ERP", {
    "Odoo, versions 8 to 18": ["odoo-ai-spreadsheet", "odoo-command-line", "client-debt-limit"],
    "ERP framework design": ["j-erp"],
  }),
  ...group("Backend", {
    Laravel: ["otacenter", "stock-management", "7isab"],
    "Node.js": ["realtime-packages"],
    "REST API design": ["otacenter", "j-erp"],
    "Access control and sessions": ["j-erp", "otacenter"],
  }),
  ...group("Real-time", {
    "WebSockets, Socket.IO and Pusher": ["realtime-packages", "pusher-client-cpp", "chat-app"],
    "Laravel Echo": ["realtime-packages"],
  }),
  ...group("Frontend", {
    React: ["otacenter", "j-erp", "codesecretary"],
    "Vue.js": [],
    "Tailwind CSS": ["j-erp"],
  }),
  ...group("Mobile", {
    Flutter: ["realtime-packages", "chat-app", "beda3a"],
    "React Native and Expo": ["otacenter", "7isab"],
    "Native Android modules": ["otacenter", "ussd-command"],
  }),
  ...group("AI and machine learning", {
    "Agents and tool calling": ["localmind", "odoo-ai-spreadsheet"],
    "MCP servers": [],
    "Local models with llama.cpp": ["localmind"],
    "Local models with Ollama": [],
    "OpenAI, Anthropic and Gemini": ["odoo-ai-spreadsheet"],
    "LoRA fine-tuning on a processor": ["darija-llm-lab"],
    "Filtering and auditing data": ["darija-llm-lab"],
  }),
  ...group("Computer vision", {
    "Face detection and recognition with OpenCV": ["face-recognition"],
  }),
  ...group("Robotics and electronics", {
    "Arduino, sensors and motors": ["autonomous-car"],
  }),
  ...group("Infrastructure", {
    Docker: ["otacenter", "j-erp"],
    "Linux, Nginx and OpenResty": [],
    "Automatic checks (CI/CD)": ["codesecretary"],
    "WordPress plugins": [],
  }),
  ...group("Databases", {
    PostgreSQL: ["j-erp", "codesecretary", "7isab"],
    SQLite: ["localmind", "beda3a"],
    Redis: ["realtime-packages", "ussd-command"],
    Firebase: ["factory-system-lite"],
    "MySQL and MongoDB": [],
  }),
  ...group("Learning now", {
    "SCADA, OPC UA and Modbus TCP": [],
    "Industrial IoT and digital twins": [],
    "Connecting IT with industrial systems": [],
  }),
];
