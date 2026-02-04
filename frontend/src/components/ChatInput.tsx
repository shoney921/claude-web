import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import './ChatInput.css';

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
  projectName?: string;
}

export interface ChatInputRef {
  focus: () => void;
  clear: () => void;
}

export const ChatInput = forwardRef<ChatInputRef, ChatInputProps>(
  ({ onSend, disabled, placeholder, projectName }, ref) => {
    const [message, setMessage] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(ref, () => ({
      focus: () => {
        textareaRef.current?.focus();
      },
      clear: () => {
        setMessage('');
      },
    }));

    useEffect(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
      }
    }, [message]);

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (message.trim() && !disabled) {
        onSend(message.trim());
        setMessage('');
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit(e);
      }
    };

    return (
      <form className="chat-input-form" onSubmit={handleSubmit}>
        {projectName && (
          <div className="project-indicator">
            <span className="project-icon">📁</span>
            <span className="project-name">{projectName}</span>
          </div>
        )}
        <div className="chat-input-container">
          <textarea
            ref={textareaRef}
            className="chat-input"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder || 'Type your prompt... (Enter to send, Shift+Enter for new line)'}
            disabled={disabled}
            rows={1}
          />
          <button
            type="submit"
            className="send-button"
            disabled={disabled || !message.trim()}
          >
            {disabled ? (
              <span className="loading-spinner">⟳</span>
            ) : (
              '→'
            )}
          </button>
        </div>
        <div className="input-shortcuts">
          <span>⌘K Focus</span>
          <span>⌘N New Session</span>
          <span>⌘L Clear</span>
        </div>
      </form>
    );
  }
);

ChatInput.displayName = 'ChatInput';
