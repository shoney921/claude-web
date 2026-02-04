import { useRef, useEffect } from 'react';
import { Message } from '../types';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import './ChatArea.css';

interface ChatAreaProps {
  messages: Message[];
  streamingContent: string;
  onSendMessage: (message: string) => void;
  isLoading: boolean;
}

export function ChatArea({
  messages,
  streamingContent,
  onSendMessage,
  isLoading,
}: ChatAreaProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  return (
    <div className="chat-area">
      <div className="messages-container">
        {messages.length === 0 && !streamingContent ? (
          <div className="empty-state">
            <div className="empty-icon">💬</div>
            <h2>Start a conversation</h2>
            <p>Send a message to begin chatting with Claude Code</p>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
            {streamingContent && (
              <ChatMessage
                message={{
                  id: -1,
                  conversation_id: -1,
                  role: 'assistant',
                  content: streamingContent,
                  created_at: new Date().toISOString(),
                }}
              />
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>
      <ChatInput onSend={onSendMessage} disabled={isLoading} />
    </div>
  );
}
