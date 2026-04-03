const { GraphQLScalarType, Kind } = require("graphql");

const DateTimeScalar = new GraphQLScalarType({
  name: "DateTime",
  description: "ISO DateTime scalar",
  serialize(value) {
    if (value instanceof Date) return value.toISOString();
    return value;
  },
  parseValue(value) {
    return new Date(value);
  },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING) return new Date(ast.value);
    return null;
  },
});

async function requireAuth(ctx) {
  if (!ctx.clerkId) {
    throw new Error("Not authenticated");
  }

  const me = await ctx.prisma.user.findUnique({
    where: { clerkId: ctx.clerkId },
  });

  if (!me) {
    throw new Error("User not found");
  }

  return me;
}

async function computeUnreadCount(prisma, conversationId, meId) {
  const receipt = await prisma.readReceipt.findUnique({
    where: {
      conversationId_userId: {
        conversationId,
        userId: meId,
      },
    },
  });

  const lastReadTime = receipt?.lastReadTime || new Date(0);

  return prisma.message.count({
    where: {
      conversationId,
      isDeleted: false,
      senderId: { not: meId },
      createdAt: { gt: lastReadTime },
    },
  });
}

const resolvers = {
  DateTime: DateTimeScalar,

  Query: {
    me: async (_, __, ctx) => {
      if (!ctx.clerkId) return null;

      return ctx.prisma.user.findUnique({
        where: { clerkId: ctx.clerkId },
      });
    },

    users: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      return ctx.prisma.user.findMany({
        where: {
          id: { not: me.id },
          ...(args.search && args.search.trim()
            ? {
                name: {
                  contains: args.search.trim(),
                  mode: "insensitive",
                },
              }
            : {}),
        },
        orderBy: { name: "asc" },
      });
    },

    user: async (_, args, ctx) => {
      await requireAuth(ctx);

      return ctx.prisma.user.findUnique({
        where: { id: args.id },
      });
    },

    conversations: async (_, __, ctx) => {
      const me = await requireAuth(ctx);

      const conversations = await ctx.prisma.conversation.findMany({
        where: {
          participants: {
            some: {
              userId: me.id,
            },
          },
        },
        orderBy: [
          { lastMessageTime: "desc" },
          { createdAt: "desc" },
        ],
        include: {
          participants: {
            include: { user: true },
          },
        },
      });

      return Promise.all(
        conversations.map(async (conversation) => ({
          ...conversation,
          unreadCount: await computeUnreadCount(
            ctx.prisma,
            conversation.id,
            me.id
          ),
        }))
      );
    },

    conversation: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      const conversation = await ctx.prisma.conversation.findFirst({
        where: {
          id: args.id,
          participants: {
            some: { userId: me.id },
          },
        },
        include: {
          participants: {
            include: { user: true },
          },
        },
      });

      if (!conversation) return null;

      return {
        ...conversation,
        unreadCount: await computeUnreadCount(
          ctx.prisma,
          conversation.id,
          me.id
        ),
      };
    },

    messages: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      const member = await ctx.prisma.conversationParticipant.findUnique({
        where: {
          conversationId_userId: {
            conversationId: args.conversationId,
            userId: me.id,
          },
        },
      });

      if (!member) {
        throw new Error("Forbidden");
      }

      const limit = Math.min(args.limit || 50, 100);

      return ctx.prisma.message.findMany({
        where: { conversationId: args.conversationId },
        ...(args.cursor
          ? {
              cursor: { id: args.cursor },
              skip: 1,
            }
          : {}),
        take: limit,
        orderBy: { createdAt: "asc" },
        include: {
          sender: true,
          reactions: {
            include: { user: true },
          },
        },
      });
    },

    typingUsers: async (_, args, ctx) => {
      const me = await requireAuth(ctx);
      const twoSecondsAgo = new Date(Date.now() - 2000);

      const rows = await ctx.prisma.typingIndicator.findMany({
        where: {
          conversationId: args.conversationId,
          userId: { not: me.id },
          lastTyped: { gt: twoSecondsAgo },
        },
        include: {
          user: true,
        },
      });

      return rows.map((row) => row.user);
    },
  },

  Mutation: {
    upsertUser: async (_, args, ctx) => {
      return ctx.prisma.user.upsert({
        where: { clerkId: args.clerkId },
        update: {
          name: args.name,
          email: args.email,
          imageUrl: args.imageUrl || null,
          isOnline: true,
          lastSeen: new Date(),
        },
        create: {
          clerkId: args.clerkId,
          name: args.name,
          email: args.email,
          imageUrl: args.imageUrl || null,
          isOnline: true,
          lastSeen: new Date(),
        },
      });
    },

    setPresence: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      return ctx.prisma.user.update({
        where: { id: me.id },
        data: {
          isOnline: args.isOnline,
          lastSeen: new Date(),
        },
      });
    },

    getOrCreateDM: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      if (me.id === args.otherUserId) {
        throw new Error("Cannot create DM with yourself");
      }

      const candidates = await ctx.prisma.conversation.findMany({
        where: {
          isGroup: false,
          participants: {
            some: { userId: me.id },
          },
        },
        include: {
          participants: true,
        },
      });

      const existing = candidates.find((c) => {
        const ids = c.participants.map((p) => p.userId);
        return (
          ids.length === 2 &&
          ids.includes(me.id) &&
          ids.includes(args.otherUserId)
        );
      });

      if (existing) {
        return ctx.prisma.conversation.findUniqueOrThrow({
          where: { id: existing.id },
          include: {
            participants: {
              include: { user: true },
            },
          },
        });
      }

      return ctx.prisma.conversation.create({
        data: {
          isGroup: false,
          lastMessageTime: new Date(),
          participants: {
            create: [
              { userId: me.id },
              { userId: args.otherUserId },
            ],
          },
        },
        include: {
          participants: {
            include: { user: true },
          },
        },
      });
    },

    createGroup: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      const uniqueIds = Array.from(new Set([me.id, ...args.memberIds]));

      return ctx.prisma.conversation.create({
        data: {
          isGroup: true,
          groupName: args.groupName,
          lastMessageTime: new Date(),
          participants: {
            create: uniqueIds.map((userId) => ({ userId })),
          },
        },
        include: {
          participants: {
            include: { user: true },
          },
        },
      });
    },

    sendMessage: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      const member = await ctx.prisma.conversationParticipant.findUnique({
        where: {
          conversationId_userId: {
            conversationId: args.conversationId,
            userId: me.id,
          },
        },
      });

      if (!member) {
        throw new Error("Forbidden");
      }

      const message = await ctx.prisma.message.create({
        data: {
          conversationId: args.conversationId,
          senderId: me.id,
          content: args.content,
          isDeleted: false,
        },
        include: {
          sender: true,
          reactions: {
            include: { user: true },
          },
        },
      });

      await ctx.prisma.conversation.update({
        where: { id: args.conversationId },
        data: {
          lastMessageTime: new Date(),
          lastMessagePreview: args.content.slice(0, 100),
        },
      });

      await ctx.prisma.typingIndicator.deleteMany({
        where: {
          conversationId: args.conversationId,
          userId: me.id,
        },
      });

      return message;
    },

    deleteMessage: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      const message = await ctx.prisma.message.findUnique({
        where: { id: args.messageId },
      });

      if (!message) {
        throw new Error("Message not found");
      }

      if (message.senderId !== me.id) {
        throw new Error("Not your message");
      }

      await ctx.prisma.message.update({
        where: { id: args.messageId },
        data: {
          isDeleted: true,
        },
      });

      return true;
    },

    toggleReaction: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      const existing = await ctx.prisma.reaction.findUnique({
        where: {
          messageId_userId_emoji: {
            messageId: args.messageId,
            userId: me.id,
            emoji: args.emoji,
          },
        },
      });

      if (existing) {
        await ctx.prisma.reaction.delete({
          where: { id: existing.id },
        });
      } else {
        await ctx.prisma.reaction.create({
          data: {
            messageId: args.messageId,
            userId: me.id,
            emoji: args.emoji,
          },
        });
      }

      return ctx.prisma.message.findUniqueOrThrow({
        where: { id: args.messageId },
        include: {
          sender: true,
          reactions: {
            include: { user: true },
          },
        },
      });
    },

    setTyping: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      await ctx.prisma.typingIndicator.upsert({
        where: {
          conversationId_userId: {
            conversationId: args.conversationId,
            userId: me.id,
          },
        },
        update: {
          lastTyped: new Date(),
        },
        create: {
          conversationId: args.conversationId,
          userId: me.id,
          lastTyped: new Date(),
        },
      });

      return true;
    },

    markAsRead: async (_, args, ctx) => {
      const me = await requireAuth(ctx);

      await ctx.prisma.readReceipt.upsert({
        where: {
          conversationId_userId: {
            conversationId: args.conversationId,
            userId: me.id,
          },
        },
        update: {
          lastReadTime: new Date(),
        },
        create: {
          conversationId: args.conversationId,
          userId: me.id,
          lastReadTime: new Date(),
        },
      });

      return true;
    },
  },

  Conversation: {
    participants: async (parent, _, ctx) => {
      if (parent.participants) return parent.participants;

      return ctx.prisma.conversationParticipant.findMany({
        where: { conversationId: parent.id },
        include: { user: true },
      });
    },

    messages: async (parent, args, ctx) => {
      const limit = Math.min(args.limit || 50, 100);

      return ctx.prisma.message.findMany({
        where: { conversationId: parent.id },
        ...(args.cursor
          ? {
              cursor: { id: args.cursor },
              skip: 1,
            }
          : {}),
        take: limit,
        orderBy: { createdAt: "asc" },
        include: {
          sender: true,
          reactions: {
            include: { user: true },
          },
        },
      });
    },

    unreadCount: async (parent, _, ctx) => {
      if (typeof parent.unreadCount === "number") {
        return parent.unreadCount;
      }

      const me = await requireAuth(ctx);
      return computeUnreadCount(ctx.prisma, parent.id, me.id);
    },
  },

  ConversationParticipant: {
    user: async (parent, _, ctx) => {
      if (parent.user) return parent.user;

      return ctx.prisma.user.findUniqueOrThrow({
        where: { id: parent.userId },
      });
    },
  },

  Message: {
    sender: async (parent, _, ctx) => {
      if (parent.sender) return parent.sender;

      return ctx.prisma.user.findUniqueOrThrow({
        where: { id: parent.senderId },
      });
    },

    conversationId: (parent) => parent.conversationId,

    reactions: async (parent, _, ctx) => {
      if (parent.reactions) return parent.reactions;

      return ctx.prisma.reaction.findMany({
        where: { messageId: parent.id },
        include: { user: true },
        orderBy: { createdAt: "asc" },
      });
    },
  },

  Reaction: {
    user: async (parent, _, ctx) => {
      if (parent.user) return parent.user;

      return ctx.prisma.user.findUniqueOrThrow({
        where: { id: parent.userId },
      });
    },
  },
};

module.exports = { resolvers };