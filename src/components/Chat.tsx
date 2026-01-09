import { useState, useEffect, useRef } from 'react';
import { Send, Search, Plus, MoreVertical, Phone, Video, Info, Smile, Paperclip, Image, Mic, Users, User, MessageSquare, Check, CheckCheck, Reply, Forward, Copy, Trash2, Edit, X, Upload, File, Camera, UserPlus, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { getSocket } from '@/lib/socket';
import api from '@/lib/api';
import { format, isToday, isYesterday, formatDistanceToNow } from 'date-fns';

interface User {
  _id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  roleId?: {
    _id: string;
    roleName: string;
  };
}

interface ChatParticipant {
  user: User;
  role: 'admin' | 'member';
  joinedAt: string;
  lastSeenAt: string;
}

interface Chat {
  _id: string;
  name?: string;
  type: 'direct' | 'group';
  participants: ChatParticipant[];
  lastMessage?: Message;
  lastMessageAt: string;
  unreadCount?: number;
}

interface Message {
  _id: string;
  chat: string;
  sender: User;
  content?: string;
  messageType: 'text' | 'image' | 'file' | 'voice' | 'video' | 'system';
  attachments?: any[];
  replyTo?: Message;
  edited?: boolean;
  createdAt: string;
  updatedAt: string;
  readBy: any[];
  reactions: any[];
  status?: 'sending' | 'sent' | 'delivered' | 'read';
}

interface MessageStatus {
  sent: boolean;
  delivered: boolean;
  read: boolean;
}

export const Chat = () => {
  const [chats, setChats] = useState<Chat[]>([]);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<User[]>([]);
  const [isUserSearchOpen, setIsUserSearchOpen] = useState(false);
  const [isGroupCreateOpen, setIsGroupCreateOpen] = useState(false);
  const [isNewChatMenuOpen, setIsNewChatMenuOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState<File[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [messageStatuses, setMessageStatuses] = useState<Record<string, MessageStatus>>({});

  // Group creation state
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [selectedParticipants, setSelectedParticipants] = useState<User[]>([]);

  // User list state for new chat
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersPage, setUsersPage] = useState(1);
  const [hasMoreUsers, setHasMoreUsers] = useState(true);

  const socket = getSocket();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  // Scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load users when new chat dialog opens
  useEffect(() => {
    console.log('User search dialog state changed:', isUserSearchOpen, 'Users loaded:', allUsers.length);
    if (isUserSearchOpen && allUsers.length === 0) {
      console.log('Loading users for new chat dialog...');
      loadUsers(1, false);
    }
  }, [isUserSearchOpen]);

  // Load users when group creation dialog opens
  useEffect(() => {
    console.log('Group creation dialog state changed:', isGroupCreateOpen, 'Users loaded:', allUsers.length);
    if (isGroupCreateOpen && allUsers.length === 0) {
      console.log('Loading users for group creation dialog...');
      loadUsers(1, false);
    }
  }, [isGroupCreateOpen]);

  // Load chats
  const loadChats = async () => {
    try {
      console.log('Loading chats...');
      const response = await api.getChats();
      console.log('Chats response:', response);
      if (response.success) {
        setChats(response.data);
        console.log('Chats loaded:', response.data.length);
      } else {
        console.error('Failed to load chats:', response.message);
      }
    } catch (error) {
      console.error('Failed to load chats:', error);
    }
  };

  // Load messages for selected chat
  const loadMessages = async (chatId: string) => {
    try {
      const response = await api.getChatMessages(chatId);
      if (response.success) {
        setMessages(response.data);
      }
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  // Initialize socket connection and load data
  useEffect(() => {
    loadChats();

      // Join chat socket events
      socket.on('new_message', (message: Message) => {
        if (message.chat === selectedChat?._id) {
          setMessages(prev => [...prev, { ...message, status: 'delivered' }]);
        }
        // Update chat list
        loadChats();
      });

      socket.on('message_status_update', (data: { messageId: string, status: MessageStatus }) => {
        updateMessageStatus(data.messageId, data.status);
      });

      socket.on('chat_notification', (notification) => {
        loadChats(); // Refresh to show new message indicators
      });

      socket.on('user_typing', ({ userId, chatId }) => {
        if (chatId === selectedChat?._id && userId !== socket.userId) {
          setIsTyping(true);
        }
      });

      socket.on('user_stopped_typing', ({ userId, chatId }) => {
        if (chatId === selectedChat?._id) {
          setIsTyping(false);
        }
      });

      socket.on('reaction_updated', ({ messageId, emoji, userId, action }) => {
        // Update message reactions
        setMessages(prev => prev.map(msg =>
          msg._id === messageId
            ? {
                ...msg,
                reactions: action === 'add'
                  ? [...msg.reactions, { emoji, user: { _id: userId } }]
                  : msg.reactions.filter(r => !(r.emoji === emoji && r.user._id === userId))
              }
            : msg
        ));
      });

      return () => {
        socket.off('new_message');
        socket.off('chat_notification');
        socket.off('user_typing');
        socket.off('user_stopped_typing');
        socket.off('reaction_updated');
      };
  }, [selectedChat]);

  // Join chat when selected
  useEffect(() => {
    console.log('Selected chat changed:', selectedChat);
    if (selectedChat) {
      console.log('Joining chat:', selectedChat._id);
      socket.emit('join_chat', { chatId: selectedChat._id, userId: socket.userId });
      loadMessages(selectedChat._id);
    }

    return () => {
      if (selectedChat) {
        console.log('Leaving chat:', selectedChat._id);
        socket.emit('leave_chat', { chatId: selectedChat._id });
      }
    };
  }, [selectedChat]);

  // Load all users with pagination for new chat
  const loadUsers = async (page: number = 1, append: boolean = false) => {
    console.log('Loading users:', { page, append });
    setUsersLoading(true);
    try {
      const response = await api.searchChatUsers('', page, 10);
      console.log('Users response:', response);
      if (response.success) {
        const newUsers = response.data || [];
        const pagination = response.pagination || {};

        console.log('Loaded users:', newUsers.length, 'Has more:', pagination.hasMore);

        if (append) {
          setAllUsers(prev => [...prev, ...newUsers]);
          setFilteredUsers(prev => [...prev, ...newUsers]);
        } else {
          setAllUsers(newUsers);
          setFilteredUsers(newUsers);
        }
        setHasMoreUsers(pagination.hasMore || false);
      } else {
        console.error('API returned success=false:', response);
      }
    } catch (error) {
      console.error('Failed to load users:', error);
    } finally {
      setUsersLoading(false);
    }
  };

  // Search users for new chat
  const searchUsers = async (query: string) => {
    if (!query.trim()) {
      // If no query, show all loaded users
      setFilteredUsers(allUsers);
      return;
    }

    if (query.length < 2) {
      setFilteredUsers([]);
      return;
    }

    try {
      const response = await api.searchChatUsers(query, 1, 50); // Get more results when searching
      if (response.success) {
        setFilteredUsers(response.data || []);
      }
    } catch (error) {
      console.error('Failed to search users:', error);
      // Fallback to local filtering
      const filtered = allUsers.filter(user =>
        user.name.toLowerCase().includes(query.toLowerCase()) ||
        user.email.toLowerCase().includes(query.toLowerCase())
      );
      setFilteredUsers(filtered);
    }
  };

  // Load more users for infinite scroll
  const loadMoreUsers = () => {
    if (!usersLoading && hasMoreUsers) {
      const nextPage = usersPage + 1;
      setUsersPage(nextPage);
      loadUsers(nextPage, true);
    }
  };

  // Create direct chat
  const createDirectChat = async (user: User) => {
    try {
      const response = await api.createDirectChat(user._id);

      if (response.success) {
        // Add the new chat to the list and select it
        setChats(prev => [response.data, ...prev.filter(c => c._id !== response.data._id)]);
        setSelectedChat(response.data);
        setIsUserSearchOpen(false);
        setUserSearchQuery('');
        setUserSearchResults([]);
        toast.success('Chat created successfully');
      } else {
        toast.error(response.message || 'Failed to create chat');
      }
    } catch (error: any) {
      toast.error(error?.message || 'Failed to create chat');
    }
  };

  // Create group chat
  const createGroupChat = async () => {
    if (!groupName.trim() || selectedParticipants.length === 0) return;

    try {
      const response = await api.createGroupChat({
        name: groupName.trim(),
        description: groupDescription.trim(),
        participantIds: selectedParticipants.map(p => p._id)
      });

      if (response.success) {
        // Add the new chat to the list and select it
        setChats(prev => [response.data, ...prev.filter(c => c._id !== response.data._id)]);
        setSelectedChat(response.data);
        setIsGroupCreateOpen(false);
        setGroupName('');
        setGroupDescription('');
        setSelectedParticipants([]);
        setUserSearchQuery('');
        setUserSearchResults([]);
        toast.success('Group created successfully');
      } else {
        toast.error(response.message || 'Failed to create group');
      }
    } catch (error: any) {
      toast.error(error?.message || 'Failed to create group');
    }
  };

  // Send message
  const sendMessage = async () => {
    if ((!newMessage.trim() && uploadingFiles.length === 0) || !selectedChat) return;

    const messageContent = newMessage.trim();
    const files = [...uploadingFiles];

    // Clear inputs
    setNewMessage('');
    setUploadingFiles([]);
    setReplyingTo(null);

    // Stop typing indicator
    socket.emit('typing_stop', { chatId: selectedChat._id, userId: socket.userId });

    try {
      if (files.length > 0) {
        // Handle file uploads
        for (const file of files) {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('chatId', selectedChat._id);
          formData.append('messageType', file.type.startsWith('image/') ? 'image' : 'file');
          if (messageContent) formData.append('content', messageContent);
          if (replyingTo) formData.append('replyTo', replyingTo._id);

          // Add temporary message with sending status
          const tempMessage: Message = {
            _id: `temp-${Date.now()}-${Math.random()}`,
            chat: selectedChat._id,
            sender: { _id: socket.userId, name: 'You', email: '' },
            content: messageContent,
            messageType: file.type.startsWith('image/') ? 'image' : 'file',
            attachments: [{ filename: file.name, originalName: file.name, mimeType: file.type, size: file.size, url: URL.createObjectURL(file) }],
            replyTo: replyingTo || undefined,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            readBy: [],
            reactions: [],
            status: 'sending'
          };
          setMessages(prev => [...prev, tempMessage]);

          try {
            const response = await api.uploadFile(formData);
            if (response.success) {
              // Update with real message data
              setMessages(prev => prev.map(msg =>
                msg._id === tempMessage._id ? { ...response.data, status: 'sent' } : msg
              ));
              updateMessageStatus(response.data._id, { sent: true, delivered: false, read: false });
            }
          } catch (error) {
            // Remove failed message
            setMessages(prev => prev.filter(msg => msg._id !== tempMessage._id));
            toast.error(`Failed to upload ${file.name}`);
          }
        }
      } else {
        // Handle text messages
        socket.emit('send_message', {
          chatId: selectedChat._id,
          content: messageContent,
          messageType: 'text',
          replyTo: replyingTo?._id
        });
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      toast.error('Failed to send message');
    }
  };

  // Handle typing
  const handleTyping = () => {
    if (!selectedChat) return;

    socket.emit('typing_start', { chatId: selectedChat._id, userId: socket.userId });

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing_stop', { chatId: selectedChat._id, userId: socket.userId });
    }, 2000);
  };

  // File upload functions
  const handleFileSelect = (files: FileList | null, type: 'image' | 'file') => {
    if (!files) return;

    const maxSize = type === 'image' ? 5 * 1024 * 1024 : 10 * 1024 * 1024; // 5MB for images, 10MB for files
    const allowedTypes = type === 'image'
      ? ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
      : ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];

    Array.from(files).forEach(file => {
      if (file.size > maxSize) {
        toast.error(`${file.name} is too large. Max size: ${type === 'image' ? '5MB' : '10MB'}`);
        return;
      }

      if (!allowedTypes.includes(file.type)) {
        toast.error(`${file.name} has unsupported file type`);
        return;
      }

      setUploadingFiles(prev => [...prev, file]);
    });
  };

  const removeUploadingFile = (index: number) => {
    setUploadingFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Message status functions
  const updateMessageStatus = (messageId: string, status: MessageStatus) => {
    setMessageStatuses(prev => ({ ...prev, [messageId]: status }));
  };

  const getMessageStatus = (message: Message) => {
    const status = messageStatuses[message._id] || { sent: false, delivered: false, read: false };
    return status;
  };

  // Format message time
  const formatMessageTime = (dateString: string) => {
    const date = new Date(dateString);
    if (isToday(date)) {
      return format(date, 'HH:mm');
    } else if (isYesterday(date)) {
      return 'Yesterday';
    } else {
      return format(date, 'MMM dd');
    }
  };

  // Handle message actions
  const handleMessageReply = (message: Message) => {
    setReplyingTo(message);
    setSelectedMessage(null);
  };

  const handleMessageDelete = async (messageId: string) => {
    try {
      const response = await api.deleteMessage(messageId);
      if (response.success) {
        setMessages(prev => prev.filter(msg => msg._id !== messageId));
        toast.success('Message deleted');
      }
    } catch (error) {
      toast.error('Failed to delete message');
    }
    setSelectedMessage(null);
  };

  const clearReply = () => {
    setReplyingTo(null);
  };

  // Get chat display name
  const getChatDisplayName = (chat: Chat) => {
    if (chat.name) return chat.name;

    // For direct chats, show other participant's name
    const otherParticipant = chat.participants.find(p => p.user._id !== socket.userId);
    return otherParticipant?.user.name || 'Unknown';
  };

  // Get chat avatar
  const getChatAvatar = (chat: Chat) => {
    if (chat.type === 'group') {
      return <Users className="h-4 w-4" />;
    }

    const otherParticipant = chat.participants.find(p => p.user._id !== socket.userId);
    return otherParticipant?.user.avatarUrl ? (
      <AvatarImage src={otherParticipant.user.avatarUrl} />
    ) : (
      <AvatarFallback>
        {otherParticipant?.user.name?.split(' ').map(n => n[0]).join('') || 'U'}
      </AvatarFallback>
    );
  };

  return (
    <div className="h-full flex bg-gray-50">
      {/* Sidebar */}
      <div className="w-80 bg-white border-r border-gray-200 flex flex-col shadow-sm">
        {/* Header */}
        <div className="p-4 bg-green-600 text-white">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-light">SISGAIN Chat</h2>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" className="text-white hover:bg-green-700 p-2">
                <Search className="h-5 w-5" />
              </Button>
              <Dialog open={isNewChatMenuOpen} onOpenChange={setIsNewChatMenuOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="ghost" className="text-white hover:bg-green-700 p-2">
                    <Plus className="h-5 w-5" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="text-center">New Chat</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <Button
                        variant="outline"
                        className="flex flex-col items-center gap-3 p-6 h-auto hover:bg-green-50 hover:border-green-200"
                        onClick={() => {
                          console.log('Opening new chat dialog...');
                          setIsNewChatMenuOpen(false);
                          setIsUserSearchOpen(true);
                        }}
                      >
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                          <User className="h-6 w-6 text-green-600" />
                        </div>
                        <div className="text-center">
                          <p className="font-medium text-gray-900">New Chat</p>
                          <p className="text-sm text-gray-500">Start a conversation</p>
                        </div>
                      </Button>

                      <Button
                        variant="outline"
                        className="flex flex-col items-center gap-3 p-6 h-auto hover:bg-green-50 hover:border-green-200"
                        onClick={() => {
                          setIsNewChatMenuOpen(false);
                          setIsGroupCreateOpen(true);
                        }}
                      >
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                          <Users className="h-6 w-6 text-green-600" />
                        </div>
                        <div className="text-center">
                          <p className="font-medium text-gray-900">New Group</p>
                          <p className="text-sm text-gray-500">Create a group chat</p>
                        </div>
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {/* New Chat Dialog */}
          <Dialog open={isUserSearchOpen} onOpenChange={(open) => {
            setIsUserSearchOpen(open);
            if (!open) {
              setUserSearchQuery('');
              setFilteredUsers(allUsers);
            }
          }}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>New Chat</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="Search contacts..."
                  value={userSearchQuery}
                  onChange={(e) => {
                    setUserSearchQuery(e.target.value);
                    searchUsers(e.target.value);
                  }}
                  className="w-full"
                />
                <div className="space-y-2 max-h-80 overflow-y-auto"
                     onScroll={(e) => {
                       const target = e.target as HTMLDivElement;
                       if (target.scrollTop + target.clientHeight >= target.scrollHeight - 100) {
                         loadMoreUsers();
                       }
                     }}>
                  {filteredUsers.length === 0 && !usersLoading && userSearchQuery.length >= 2 && (
                    <p className="text-center text-gray-500 py-4">No users found</p>
                  )}
                  {filteredUsers.map((user) => (
                    <div
                      key={user._id}
                      className="flex items-center gap-3 p-3 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors"
                      onClick={() => createDirectChat(user)}
                    >
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={user.avatarUrl} />
                        <AvatarFallback className="bg-green-100 text-green-600">
                          {user.name.split(' ').map(n => n[0]).join('')}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{user.name}</p>
                        <p className="text-sm text-gray-500">{user.email}</p>
                        {user.roleId && (
                          <p className="text-xs text-green-600 font-medium">
                            {user.roleId.roleName}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                  {usersLoading && (
                    <div className="text-center py-4">
                      <div className="inline-block w-4 h-4 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
                      <p className="text-sm text-gray-500 mt-2">Loading more users...</p>
                    </div>
                  )}
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* New Group Dialog */}
          <Dialog open={isGroupCreateOpen} onOpenChange={(open) => {
            setIsGroupCreateOpen(open);
            if (!open) {
              setUserSearchQuery('');
              setFilteredUsers(allUsers);
              setSelectedParticipants([]);
              setGroupName('');
              setGroupDescription('');
            }
          }}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>New Group</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Input
                    placeholder="Group name"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div>
                  <Input
                    placeholder="Group description (optional)"
                    value={groupDescription}
                    onChange={(e) => setGroupDescription(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-2">Add participants</p>
                  <Input
                    placeholder="Search users to add..."
                    value={userSearchQuery}
                    onChange={(e) => {
                      setUserSearchQuery(e.target.value);
                      searchUsers(e.target.value);
                    }}
                    className="w-full mb-2"
                  />
                  <div className="space-y-2 max-h-40 overflow-y-auto border rounded-lg p-2"
                       onScroll={(e) => {
                         const target = e.target as HTMLDivElement;
                         if (target.scrollTop + target.clientHeight >= target.scrollHeight - 100) {
                           loadMoreUsers();
                         }
                       }}>
                    {filteredUsers.length === 0 && !usersLoading && userSearchQuery.length >= 2 && (
                      <p className="text-center text-gray-500 py-4">No users found</p>
                    )}
                    {filteredUsers.slice(0, 20).map((user) => {
                      const isSelected = selectedParticipants.some(p => p._id === user._id);
                      return (
                        <div
                          key={user._id}
                          className={`flex items-center gap-3 p-2 rounded cursor-pointer transition-colors ${
                            isSelected ? 'bg-green-100' : 'hover:bg-gray-100'
                          }`}
                          onClick={() => {
                            if (isSelected) {
                              setSelectedParticipants(prev => prev.filter(p => p._id !== user._id));
                            } else {
                              setSelectedParticipants(prev => [...prev, user]);
                            }
                          }}
                        >
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={user.avatarUrl} />
                            <AvatarFallback className="bg-green-100 text-green-600 text-xs">
                              {user.name.split(' ').map(n => n[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1">
                            <p className="text-sm font-medium">{user.name}</p>
                            <p className="text-xs text-gray-500">{user.email}</p>
                            {user.roleId && (
                              <p className="text-xs text-green-600 font-medium">
                                {user.roleId.roleName}
                              </p>
                            )}
                          </div>
                          {isSelected && (
                            <div className="w-5 h-5 bg-green-600 rounded-full flex items-center justify-center">
                              <Check className="h-3 w-3 text-white" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {usersLoading && (
                      <div className="text-center py-2">
                        <div className="inline-block w-3 h-3 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
                      </div>
                    )}
                  </div>
                  {selectedParticipants.length > 0 && (
                    <div className="mt-2">
                      <p className="text-sm text-gray-600">
                        {selectedParticipants.length} participant{selectedParticipants.length !== 1 ? 's' : ''} selected
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsGroupCreateOpen(false);
                      setGroupName('');
                      setGroupDescription('');
                      setSelectedParticipants([]);
                      setUserSearchQuery('');
                    }}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => createGroupChat()}
                    disabled={!groupName.trim() || selectedParticipants.length === 0}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    Create Group
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search chats..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-green-700 border-green-600 text-white placeholder:text-green-200"
            />
          </div>
        </div>

        {/* Chat List */}
        <ScrollArea className="flex-1">
          <div className="divide-y divide-gray-100">
            {chats
              .filter(chat =>
                getChatDisplayName(chat).toLowerCase().includes(searchQuery.toLowerCase())
              )
              .map((chat) => (
                <div
                  key={chat._id}
                  className={`p-4 cursor-pointer transition-colors hover:bg-gray-50 ${
                    selectedChat?._id === chat._id ? 'bg-green-50 border-r-2 border-green-600' : ''
                  }`}
                  onClick={() => {
                    console.log('Chat selected:', chat);
                    setSelectedChat(chat);
                  }}
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      {getChatAvatar(chat)}
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-medium text-gray-900 truncate">
                          {getChatDisplayName(chat)}
                        </p>
                        {chat.lastMessageAt && (
                          <span className="text-xs text-gray-500">
                            {formatMessageTime(chat.lastMessageAt)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-gray-600 truncate">
                          {chat.lastMessage?.content ? (
                            chat.lastMessage.sender._id === socket.userId ? `You: ${chat.lastMessage.content}` : chat.lastMessage.content
                          ) : (
                            chat.type === 'direct' ? 'Tap to start chatting' : 'Group created'
                          )}
                        </p>
                        {chat.unreadCount && chat.unreadCount > 0 && (
                          <Badge className="ml-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs bg-green-600 hover:bg-green-700">
                            {chat.unreadCount > 9 ? '9+' : chat.unreadCount}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </ScrollArea>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col bg-gray-50">
        {console.log('Rendering chat area, selectedChat:', selectedChat)}
        {selectedChat ? (
          <>
            {/* Chat Header */}
            <div className="p-4 bg-white border-b border-gray-200 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    {getChatAvatar(selectedChat)}
                  </Avatar>
                  <div>
                    <h3 className="font-medium text-gray-900">{getChatDisplayName(selectedChat)}</h3>
                    <p className="text-sm text-gray-500">
                      {selectedChat.type === 'group'
                        ? `${selectedChat.participants.length} members`
                        : isTyping ? 'typing...' : 'online'
                      }
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="ghost" className="text-gray-600 hover:bg-gray-100">
                    <Search className="h-5 w-5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="text-gray-600 hover:bg-gray-100">
                    <Phone className="h-5 w-5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="text-gray-600 hover:bg-gray-100">
                    <Video className="h-5 w-5" />
                  </Button>
                  <Button size="sm" variant="ghost" className="text-gray-600 hover:bg-gray-100">
                    <Info className="h-5 w-5" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-2">
                {messages.map((message, index) => {
                  const isOwn = message.sender._id === socket.userId;
                  const showAvatar = !isOwn && (index === 0 || messages[index - 1].sender._id !== message.sender._id);
                  const showTime = index === 0 || new Date(message.createdAt).getTime() - new Date(messages[index - 1].createdAt).getTime() > 5 * 60 * 1000;

                  return (
                    <div key={message._id}>
                      {showTime && (
                        <div className="flex justify-center my-4">
                          <span className="bg-gray-200 text-gray-600 px-3 py-1 rounded-full text-xs">
                            {formatMessageTime(message.createdAt)}
                          </span>
                        </div>
                      )}

                      {/* Reply indicator */}
                      {message.replyTo && (
                        <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-1`}>
                          <div className={`max-w-xs px-3 py-2 rounded-lg border-l-4 ${
                            isOwn ? 'border-green-600 bg-green-50' : 'border-gray-300 bg-gray-100'
                          }`}>
                            <p className="text-xs text-gray-600">Replying to {message.replyTo.sender.name}</p>
                            <p className="text-sm truncate">{message.replyTo.content}</p>
                          </div>
                        </div>
                      )}

                      <div className={`flex gap-2 group ${isOwn ? 'justify-end' : 'justify-start'}`}>
                        {!isOwn && showAvatar && (
                          <Avatar className="h-8 w-8 flex-shrink-0">
                            <AvatarImage src={message.sender.avatarUrl} />
                            <AvatarFallback className="bg-green-100 text-green-600 text-xs">
                              {message.sender.name.split(' ').map(n => n[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                        )}
                        {!isOwn && !showAvatar && <div className="w-8" />}

                        <div className="relative max-w-xs lg:max-w-md">
                          {/* Message bubble */}
                          <div
                            className={`px-4 py-2 rounded-2xl shadow-sm cursor-pointer hover:opacity-95 transition-opacity ${
                              isOwn
                                ? 'bg-green-600 text-white'
                                : 'bg-white text-gray-900 border border-gray-200'
                            }`}
                            onClick={() => setSelectedMessage(selectedMessage?._id === message._id ? null : message)}
                          >
                            {!isOwn && showAvatar && (
                              <p className="text-xs font-medium text-gray-600 mb-1">
                                {message.sender.name}
                              </p>
                            )}

                            {/* File/Image content */}
                            {message.attachments && message.attachments.length > 0 && (
                              <div className="mb-2">
                                {message.attachments.map((attachment, idx) => (
                                  <div key={idx} className="mb-2">
                                    {attachment.mimeType.startsWith('image/') ? (
                                      <img
                                        src={attachment.url}
                                        alt={attachment.originalName}
                                        className="max-w-full rounded-lg cursor-pointer"
                                        onClick={() => window.open(attachment.url, '_blank')}
                                      />
                                    ) : (
                                      <div className="flex items-center gap-2 p-2 bg-gray-100 rounded-lg">
                                        <File className="h-4 w-4 text-gray-600" />
                                        <span className="text-sm truncate">{attachment.originalName}</span>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {message.content && <p className="text-sm leading-relaxed">{message.content}</p>}

                            <div className={`flex items-center gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
                              <span className={`text-xs ${isOwn ? 'text-green-100' : 'text-gray-500'}`}>
                                {format(new Date(message.createdAt), 'HH:mm')}
                              </span>
                              {message.edited && (
                                <span className={`text-xs ${isOwn ? 'text-green-100' : 'text-gray-500'}`}>edited</span>
                              )}
                              {isOwn && (
                                <div className="flex items-center">
                                  {getMessageStatus(message).read ? (
                                    <CheckCheck className="h-3 w-3 text-blue-300" />
                                  ) : getMessageStatus(message).delivered ? (
                                    <CheckCheck className="h-3 w-3 text-gray-300" />
                                  ) : (
                                    <Check className="h-3 w-3 text-gray-300" />
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Message actions menu */}
                          {selectedMessage?._id === message._id && (
                            <div className={`absolute top-0 ${isOwn ? 'left-0' : 'right-0'} mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-10`}>
                              <div className="flex gap-1 p-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 w-8 p-0"
                                  onClick={() => handleMessageReply(message)}
                                >
                                  <Reply className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 w-8 p-0"
                                  onClick={() => navigator.clipboard.writeText(message.content || '')}
                                >
                                  <Copy className="h-4 w-4" />
                                </Button>
                                {isOwn && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                                    onClick={() => handleMessageDelete(message._id)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {isOwn && showAvatar && (
                          <Avatar className="h-8 w-8 flex-shrink-0">
                            <AvatarImage src={socket.user?.avatarUrl} />
                            <AvatarFallback className="bg-green-100 text-green-600 text-xs">
                              {socket.user?.name?.split(' ').map(n => n[0]).join('') || 'U'}
                            </AvatarFallback>
                          </Avatar>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Typing indicator */}
                {isTyping && (
                  <div className="flex gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-green-100 text-green-600">...</AvatarFallback>
                    </Avatar>
                    <div className="bg-white px-4 py-2 rounded-2xl border border-gray-200">
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Reply indicator */}
            {replyingTo && (
              <div className="px-4 py-2 bg-gray-100 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 flex-1">
                    <Reply className="h-4 w-4 text-gray-600" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">
                        Replying to {replyingTo.sender.name}
                      </p>
                      <p className="text-sm text-gray-600 truncate">
                        {replyingTo.content}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0"
                      onClick={clearReply}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* File uploads preview */}
            {uploadingFiles.length > 0 && (
              <div className="px-4 py-2 bg-gray-50 border-t border-gray-200">
                <div className="flex gap-2 overflow-x-auto">
                  {uploadingFiles.map((file, index) => (
                    <div key={index} className="relative flex-shrink-0">
                      {file.type.startsWith('image/') ? (
                        <img
                          src={URL.createObjectURL(file)}
                          alt={file.name}
                          className="h-16 w-16 object-cover rounded-lg border"
                        />
                      ) : (
                        <div className="h-16 w-16 bg-gray-200 rounded-lg border flex items-center justify-center">
                          <File className="h-6 w-6 text-gray-600" />
                        </div>
                      )}
                      <Button
                        size="sm"
                        variant="destructive"
                        className="absolute -top-2 -right-2 h-5 w-5 p-0 rounded-full"
                        onClick={() => removeUploadingFile(index)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                      <p className="text-xs text-gray-600 mt-1 truncate max-w-16">
                        {file.name}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Message Input */}
            <div className="p-4 bg-white border-t border-gray-200">
              <div className="flex items-end gap-2">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files, 'image')}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files, 'file')}
                />

                <Button
                  size="sm"
                  variant="ghost"
                  className="text-gray-600 hover:bg-gray-100 p-2"
                  onClick={() => imageInputRef.current?.click()}
                >
                  <Camera className="h-5 w-5" />
                </Button>

                <Button
                  size="sm"
                  variant="ghost"
                  className="text-gray-600 hover:bg-gray-100 p-2"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-5 w-5" />
                </Button>

                <div className="flex-1 relative">
                  <textarea
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={(e) => {
                      setNewMessage(e.target.value);
                      handleTyping();
                    }}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-full resize-none focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-transparent max-h-32"
                    rows={1}
                    style={{ minHeight: '40px' }}
                  />
                </div>

                <Button
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-full"
                  onClick={sendMessage}
                  disabled={!newMessage.trim() && uploadingFiles.length === 0}
                >
                  <Send className="h-5 w-5" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center bg-gray-50">
            <div className="text-center">
              <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <MessageSquare className="h-12 w-12 text-green-600" />
              </div>
              <h3 className="text-2xl font-light text-gray-900 mb-2">SISGAIN Chat</h3>
              <p className="text-gray-600 max-w-sm">
                Select a conversation from the sidebar to start messaging
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};




