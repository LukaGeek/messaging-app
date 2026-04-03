const UPSERT_USER_MUTATION = `
  mutation UpsertUser(
    $clerkId: String!
    $name: String!
    $email: String!
    $imageUrl: String
  ) {
    upsertUser(
      clerkId: $clerkId
      name: $name
      email: $email
      imageUrl: $imageUrl
    ) {
      id
      name
      email
      imageUrl
      isOnline
      lastSeen
    }
  }
`;

const SET_PRESENCE_MUTATION = `
  mutation SetPresence($isOnline: Boolean!) {
    setPresence(isOnline: $isOnline) {
      id
      isOnline
      lastSeen
    }
  }
`;

const GET_OR_CREATE_DM_MUTATION = `
  mutation GetOrCreateDM($otherUserId: ID!) {
    getOrCreateDM(otherUserId: $otherUserId) {
      id
      isGroup
      participants {
        user {
          id
          name
        }
      }
    }
  }
`;

const CREATE_GROUP_MUTATION = `
  mutation CreateGroup($memberIds: [ID!]!, $groupName: String!) {
    createGroup(memberIds: $memberIds, groupName: $groupName) {
      id
      isGroup
      groupName
      participants {
        user {
          id
          name
        }
      }
    }
  }
`;

const SEND_MESSAGE_MUTATION = `
  mutation SendMessage($conversationId: ID!, $content: String!) {
    sendMessage(conversationId: $conversationId, content: $content) {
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
`;

const DELETE_MESSAGE_MUTATION = `
  mutation DeleteMessage($messageId: ID!) {
    deleteMessage(messageId: $messageId)
  }
`;

const TOGGLE_REACTION_MUTATION = `
  mutation ToggleReaction($messageId: ID!, $emoji: String!) {
    toggleReaction(messageId: $messageId, emoji: $emoji) {
      id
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

const SET_TYPING_MUTATION = `
  mutation SetTyping($conversationId: ID!) {
    setTyping(conversationId: $conversationId)
  }
`;

const MARK_AS_READ_MUTATION = `
  mutation MarkAsRead($conversationId: ID!) {
    markAsRead(conversationId: $conversationId)
  }
`;

module.exports = {
  UPSERT_USER_MUTATION,
  SET_PRESENCE_MUTATION,
  GET_OR_CREATE_DM_MUTATION,
  CREATE_GROUP_MUTATION,
  SEND_MESSAGE_MUTATION,
  DELETE_MESSAGE_MUTATION,
  TOGGLE_REACTION_MUTATION,
  SET_TYPING_MUTATION,
  MARK_AS_READ_MUTATION,
};