const { gql } = require("graphql-tag");

const typeDefs = gql`
  scalar DateTime

  type User {
    id: ID!
    clerkId: String!
    name: String!
    email: String!
    imageUrl: String
    isOnline: Boolean!
    lastSeen: DateTime!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type ConversationParticipant {
    id: ID!
    user: User!
    joinedAt: DateTime!
  }

  type Reaction {
    id: ID!
    emoji: String!
    user: User!
    createdAt: DateTime!
  }

  type Message {
    id: ID!
    conversationId: ID!
    sender: User!
    content: String!
    isDeleted: Boolean!
    reactions: [Reaction!]!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Conversation {
    id: ID!
    isGroup: Boolean!
    groupName: String
    participants: [ConversationParticipant!]!
    messages(limit: Int = 50, cursor: String): [Message!]!
    lastMessageTime: DateTime
    lastMessagePreview: String
    unreadCount: Int!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Query {
    me: User
    users(search: String): [User!]!
    user(id: ID!): User

    conversations: [Conversation!]!
    conversation(id: ID!): Conversation
    messages(conversationId: ID!, limit: Int = 50, cursor: String): [Message!]!
    typingUsers(conversationId: ID!): [User!]!
  }

  type Mutation {
    upsertUser(
      clerkId: String!
      name: String!
      email: String!
      imageUrl: String
    ): User!

    setPresence(isOnline: Boolean!): User!

    getOrCreateDM(otherUserId: ID!): Conversation!
    createGroup(memberIds: [ID!]!, groupName: String!): Conversation!

    sendMessage(conversationId: ID!, content: String!): Message!
    deleteMessage(messageId: ID!): Boolean!

    toggleReaction(messageId: ID!, emoji: String!): Message!

    setTyping(conversationId: ID!): Boolean!
    markAsRead(conversationId: ID!): Boolean!
  }
`;

module.exports = { typeDefs };