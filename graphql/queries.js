const ME_QUERY = `
  query Me {
    me {
      id
      clerkId
      name
      email
      imageUrl
      isOnline
      lastSeen
    }
  }
`;

const USERS_QUERY = `
  query Users($search: String) {
    users(search: $search) {
      id
      name
      email
      imageUrl
      isOnline
      lastSeen
    }
  }
`;

const CONVERSATIONS_QUERY = `
  query Conversations {
    conversations {
      id
      isGroup
      groupName
      lastMessageTime
      lastMessagePreview
      unreadCount
      participants {
        id
        user {
          id
          name
          imageUrl
          isOnline
        }
      }
    }
  }
`;

const CONVERSATION_QUERY = `
  query Conversation($id: ID!) {
    conversation(id: $id) {
      id
      isGroup
      groupName
      unreadCount
      participants {
        user {
          id
          name
        }
      }
      messages(limit: 30) {
        id
        content
        isDeleted
        createdAt
        sender {
          id
          name
        }
        reactions {
          id
          emoji
          user {
            id
            name
          }
        }
      }
    }
  }
`;

const MESSAGES_QUERY = `
  query Messages($conversationId: ID!, $limit: Int, $cursor: String) {
    messages(conversationId: $conversationId, limit: $limit, cursor: $cursor) {
      id
      content
      isDeleted
      createdAt
      sender {
        id
        name
        imageUrl
      }
      reactions {
        id
        emoji
        user {
          id
          name
        }
      }
    }
  }
`;

const TYPING_USERS_QUERY = `
  query TypingUsers($conversationId: ID!) {
    typingUsers(conversationId: $conversationId) {
      id
      name
      imageUrl
    }
  }
`;

module.exports = {
  ME_QUERY,
  USERS_QUERY,
  CONVERSATIONS_QUERY,
  CONVERSATION_QUERY,
  MESSAGES_QUERY,
  TYPING_USERS_QUERY,
};