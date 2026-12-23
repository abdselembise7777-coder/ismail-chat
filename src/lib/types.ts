export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  about: string;
};

export type Contact = {
  id: string;
  email: string;
  /** The name chosen by the owner. Empty when they rely on the account name. */
  label: string;
  /** What the interface shows: the label, then the account name, then the email. */
  name: string;
  about: string;
  registered: boolean;
};

export type Conversation = {
  id: string;
  title: string;
  isSelf: boolean;
  peer: { email: string; about: string; deleted: boolean };
  /** Set when the other person is saved in my contacts. */
  contactId: string | null;
  lastMessage: { body: string; mine: boolean; deleted: boolean } | null;
  activityAt: string;
  unread: number;
  readUpTo: number;
  peerReadUpTo: number;
  rev: number;
};

export type Message = {
  id: number;
  clientId: string;
  mine: boolean;
  body: string;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  rev: number;
};

export type ThreadPage = {
  messages: Message[];
  hasMore: boolean;
  rev: number;
  clearedUpTo: number;
};

export type StartedConversation = {
  /** Null when the email has no account yet; the contact is saved either way. */
  conversationId: string | null;
  contactId: string | null;
};
