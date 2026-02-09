'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { FiSend, FiLoader, FiTrash2, FiInfo, FiAlertCircle } from 'react-icons/fi'

const AGENT_ID = '698a720e2b84b796d8c37f48'
const AGENT_NAME = 'Chat Agent'
const MAX_CHARS = 500

const THEME_VARS = {
  '--background': '0 0% 100%',
  '--foreground': '0 0% 9%',
  '--card': '0 0% 99%',
  '--card-foreground': '0 0% 9%',
  '--popover': '0 0% 99%',
  '--popover-foreground': '0 0% 9%',
  '--primary': '0 0% 9%',
  '--primary-foreground': '0 0% 98%',
  '--secondary': '0 0% 96%',
  '--secondary-foreground': '0 0% 9%',
  '--muted': '0 0% 94%',
  '--muted-foreground': '0 0% 45%',
  '--accent': '0 0% 92%',
  '--accent-foreground': '0 0% 9%',
  '--destructive': '0 84% 60%',
  '--destructive-foreground': '0 0% 98%',
  '--border': '0 0% 90%',
  '--input': '0 0% 85%',
  '--ring': '0 0% 9%',
  '--radius': '0.875rem',
} as React.CSSProperties

interface ChatMessage {
  id: string
  role: 'user' | 'bot'
  content: string
  timestamp: string
  topic?: string
}

const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'Hi there! What can you help me with today?',
    timestamp: '10:30 AM',
  },
  {
    id: 'sample-2',
    role: 'bot',
    content: 'Hello! I can help answer questions, provide information on a wide range of topics, assist with research, or just have a friendly chat. Let me know what you need help with today!',
    timestamp: '10:30 AM',
    topic: 'general assistance',
  },
  {
    id: 'sample-3',
    role: 'user',
    content: 'Can you explain how photosynthesis works?',
    timestamp: '10:31 AM',
  },
  {
    id: 'sample-4',
    role: 'bot',
    content: 'Photosynthesis is the process by which green plants, algae, and some bacteria convert light energy into chemical energy stored in glucose. It occurs mainly in the chloroplasts of plant cells. The overall equation is: 6CO2 + 6H2O + light energy -> C6H12O6 + 6O2. In simpler terms, plants absorb carbon dioxide and water, use sunlight as energy, and produce glucose (sugar) and oxygen. The process has two main stages: the light-dependent reactions (which capture light energy) and the Calvin cycle (which uses that energy to build sugar molecules).',
    timestamp: '10:31 AM',
    topic: 'science',
  },
  {
    id: 'sample-5',
    role: 'user',
    content: 'That was really clear, thanks!',
    timestamp: '10:32 AM',
  },
  {
    id: 'sample-6',
    role: 'bot',
    content: 'You are welcome! I am glad that explanation was helpful. Feel free to ask me anything else -- whether it is more science questions, help with writing, math problems, or anything else on your mind.',
    timestamp: '10:32 AM',
    topic: 'general assistance',
  },
]

function parseAgentResponse(response: unknown): { message: string; topic?: string } {
  const res = response as Record<string, unknown> | undefined
  const result = res?.result as Record<string, unknown> | undefined
  const data = result?.data as Record<string, unknown> | undefined

  if (data?.message && typeof data.message === 'string') {
    return { message: data.message, topic: typeof data?.topic === 'string' ? data.topic : undefined }
  }
  if (result?.summary && typeof result.summary === 'string') {
    return { message: result.summary }
  }
  if (typeof result === 'string') {
    return { message: result }
  }

  const responseField = (res as Record<string, unknown> | undefined)?.response
  if (typeof responseField === 'string') {
    return { message: responseField }
  }

  if (typeof response === 'string') {
    return { message: response }
  }

  return { message: 'I received your message but could not parse the response. Please try again.' }
}

function formatTime(): string {
  const now = new Date()
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function WelcomeState() {
  return (
    <div className="flex flex-col items-center justify-center h-full py-16 px-4">
      <div className="w-14 h-14 rounded-full bg-secondary flex items-center justify-center mb-5">
        <FiInfo className="w-6 h-6 text-muted-foreground" />
      </div>
      <h2 className="text-xl font-semibold text-foreground mb-2 tracking-tight">Hi! How can I help you today?</h2>
      <p className="text-sm text-muted-foreground text-center max-w-md leading-relaxed">Type a message below to start a conversation with the Chat Agent. Ask questions, get information, or just have a friendly chat.</p>
    </div>
  )
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex w-full mb-4 ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[70%] ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed break-words whitespace-pre-wrap ${isUser ? 'bg-primary text-primary-foreground rounded-br-md' : 'bg-secondary text-secondary-foreground rounded-bl-md border border-border/50'}`}>
          {message.content}
        </div>
        <div className="flex items-center gap-2 mt-1 px-1">
          <span className="text-[11px] text-muted-foreground">{message.timestamp}</span>
          {message.topic && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-border/50 text-muted-foreground font-normal">
              {message.topic}
            </Badge>
          )}
        </div>
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div className="flex justify-start mb-4">
      <div className="bg-secondary border border-border/50 rounded-2xl rounded-bl-md px-4 py-3 flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  )
}

function AgentStatusCard({ isActive }: { isActive: boolean }) {
  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
            <span className="text-xs font-medium text-foreground">{AGENT_NAME}</span>
          </div>
          <span className="text-[10px] text-muted-foreground">
            {isActive ? 'Processing...' : 'Ready'}
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground mt-1.5 pl-4">General-purpose conversational assistant</p>
      </CardContent>
    </Card>
  )
}

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showSampleData, setShowSampleData] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentTime, setCurrentTime] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setCurrentTime(formatTime())
  }, [])

  const displayMessages = showSampleData && messages.length === 0 ? SAMPLE_MESSAGES : messages

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 50)
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [displayMessages, isLoading, scrollToBottom])

  const handleSend = useCallback(async () => {
    const trimmed = inputValue.trim()
    if (!trimmed || isLoading) return

    setError(null)

    const userTimestamp = formatTime()
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: userTimestamp,
    }

    setMessages((prev) => [...prev, userMsg])
    setInputValue('')
    setIsLoading(true)

    try {
      const response = await callAIAgent(trimmed, AGENT_ID)

      if (response?.success === false) {
        throw new Error(typeof response?.error === 'string' ? response.error : 'Agent request failed.')
      }

      const agentData = response?.response ?? response
      const parsed = parseAgentResponse(agentData)

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'bot',
        content: parsed.message,
        timestamp: formatTime(),
        topic: parsed.topic,
      }

      setMessages((prev) => [...prev, botMsg])
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      setError(errMessage)
    } finally {
      setIsLoading(false)
      inputRef.current?.focus()
    }
  }, [inputValue, isLoading])

  const handleClearChat = useCallback(() => {
    if (messages.length === 0) return
    const confirmed = window.confirm('Are you sure you want to clear the chat history?')
    if (confirmed) {
      setMessages([])
      setError(null)
    }
  }, [messages.length])

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }, [handleSend])

  const charsRemaining = MAX_CHARS - inputValue.length
  const isOverLimit = charsRemaining < 0
  const canSend = inputValue.trim().length > 0 && !isLoading && !isOverLimit

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground">
      <div className="h-screen flex flex-col max-w-3xl mx-auto" style={{ background: 'linear-gradient(135deg, hsl(0 0% 99%) 0%, hsl(210 10% 98%) 35%, hsl(0 0% 98%) 70%, hsl(220 8% 99%) 100%)' }}>
        {/* Header */}
        <header className="flex items-center justify-between px-5 py-4 border-b border-border/50 bg-card/80 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold text-foreground tracking-tight">Chatbot</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer select-none">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
              />
            </div>
            <button
              onClick={handleClearChat}
              disabled={messages.length === 0}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
            >
              <FiTrash2 className="w-3.5 h-3.5" />
              Clear Chat
            </button>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto px-5 py-4" ref={scrollRef}>
          {displayMessages.length === 0 && !isLoading ? (
            <WelcomeState />
          ) : (
            <div className="flex flex-col">
              {displayMessages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              {isLoading && <TypingIndicator />}
              {error && (
                <div className="flex justify-start mb-4">
                  <div className="max-w-[70%] flex items-start gap-2 px-4 py-3 rounded-2xl rounded-bl-md bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                    <FiAlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input Section */}
        <div className="shrink-0 border-t border-border/50 bg-card/80 backdrop-blur-md px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex-1 relative">
              <Input
                ref={inputRef}
                type="text"
                placeholder="Type your message..."
                value={inputValue}
                onChange={(e) => {
                  const val = e.target.value
                  if (val.length <= MAX_CHARS) {
                    setInputValue(val)
                  }
                }}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                maxLength={MAX_CHARS}
                className="w-full pr-16 bg-background border-border/60 focus:border-ring transition-colors text-sm placeholder:text-muted-foreground/60"
              />
              {inputValue.length > 0 && (
                <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] ${charsRemaining < 50 ? 'text-destructive' : 'text-muted-foreground/40'}`}>
                  {charsRemaining}
                </span>
              )}
            </div>
            <Button
              onClick={handleSend}
              disabled={!canSend}
              size="icon"
              className="shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 transition-all h-10 w-10"
            >
              {isLoading ? (
                <FiLoader className="w-4 h-4 animate-spin" />
              ) : (
                <FiSend className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>

        {/* Agent Status */}
        <div className="shrink-0 px-5 pb-4 pt-0">
          <AgentStatusCard isActive={isLoading} />
        </div>
      </div>
    </div>
  )
}
