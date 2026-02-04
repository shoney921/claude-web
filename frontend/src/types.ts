// ============ Project Types ============

export interface Project {
  id: number;
  name: string;
  path: string;
  description: string | null;
  default_model: string;
  allowed_tools: string;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface ProjectCreate {
  name: string;
  path: string;
  description?: string;
  default_model?: string;
  allowed_tools?: string;
}

// ============ Session Types ============

export interface Session {
  id: number;
  project_id: number;
  claude_session_id: string | null;
  title: string | null;
  status: 'active' | 'completed' | 'error';
  created_at: string;
  updated_at: string | null;
}

export interface SessionWithMessages extends Session {
  messages: Message[];
}

// ============ Message Types ============

export interface Message {
  id: number;
  session_id: number;
  role: 'user' | 'assistant' | 'system' | 'tool' | 'tool_result' | 'error';
  content: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  tool_output?: string;
  is_error: boolean;
  cost_usd?: string;
  created_at: string;
}

// ============ Directory Types ============

export interface DirectoryItem {
  name: string;
  path: string;
  is_directory: boolean;
}

export interface DirectoryListResponse {
  path: string;
  items: DirectoryItem[];
}

// ============ Auth Types ============

export interface LoginResponse {
  token: string;
  expires_at: string;
}

// ============ WebSocket Types ============

export interface WSPromptRequest {
  type: 'prompt' | 'cancel' | 'ping';
  prompt?: string;
  session_id?: number;
}

export interface WSEventResponse {
  type: 'connected' | 'session_created' | 'prompt_received' | 'system' | 'assistant' | 'user' | 'complete' | 'error' | 'cancelled' | 'pong';
  subtype?: 'init' | 'result' | 'text' | 'tool_use' | 'tool_result';
  project_id?: number;
  project_name?: string;
  working_dir?: string;
  session_id?: number | string;
  title?: string;
  content?: string;
  message?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  tool_result?: string;
  cost_usd?: number;
  is_error?: boolean;
}

// ============ App State Types ============

export interface AppState {
  isAuthenticated: boolean;
  token: string | null;
  currentProject: Project | null;
  currentSession: Session | null;
}

// ============ Legacy Types (for backward compatibility) ============

export interface Conversation {
  id: number;
  title: string | null;
  created_at: string;
  updated_at: string | null;
  is_active: boolean;
  messages?: Message[];
}

export interface ChatRequest {
  message: string;
  conversation_id?: number;
}

export interface ChatResponse {
  conversation_id: number;
  message: Message;
  response: Message;
}

export interface WebSocketMessage {
  type: 'user_message' | 'stream' | 'complete' | 'error';
  message?: Message;
  content?: string;
  error?: string;
}
