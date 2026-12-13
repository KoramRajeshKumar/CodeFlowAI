import { invokeEdgeFunction } from '@/services/edgeFunctionHelper';
import { supabase } from '@/services/supabase';

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export async function sendAiChatPrompt(
  messages: { role: 'user' | 'assistant'; content: string }[]
): Promise<string> {
  const data = await invokeEdgeFunction<{ reply: string }>('ai-chat', {
    messages,
  });
  return data.reply;
}

export async function listChatSessions(userId?: string): Promise<ChatSession[]> {
  if (!supabase || !userId) return [];
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('id, title, created_at, updated_at')
    .order('updated_at', { ascending: false })
    .limit(50);

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    title: row.title as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }));
}

export async function createChatSession(
  userId: string,
  title: string
): Promise<ChatSession> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({ user_id: userId, title: title.slice(0, 80) || 'New Chat' })
    .select('id, title, created_at, updated_at')
    .single();

  if (error) throw new Error(error.message);
  return {
    id: data.id as string,
    title: data.title as string,
    createdAt: data.created_at as string,
    updatedAt: data.updated_at as string,
  };
}

export async function listChatMessages(
  sessionId: string
): Promise<ChatMessage[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('chat_messages')
    .select('id, session_id, role, content, created_at')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    sessionId: row.session_id as string,
    role: row.role as 'user' | 'assistant',
    content: row.content as string,
    createdAt: row.created_at as string,
  }));
}

export async function saveChatMessage(
  sessionId: string,
  userId: string,
  role: 'user' | 'assistant',
  content: string
): Promise<ChatMessage> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({
      session_id: sessionId,
      user_id: userId,
      role,
      content,
    })
    .select('id, session_id, role, content, created_at')
    .single();

  if (error) throw new Error(error.message);

  // Touch session updated_at so recent chats bubble to the top
  await supabase
    .from('chat_sessions')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', sessionId);

  return {
    id: data.id as string,
    sessionId: data.session_id as string,
    role: data.role as 'user' | 'assistant',
    content: data.content as string,
    createdAt: data.created_at as string,
  };
}

export async function deleteChatSession(sessionId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('chat_sessions')
    .delete()
    .eq('id', sessionId);
  if (error) throw new Error(error.message);
}
