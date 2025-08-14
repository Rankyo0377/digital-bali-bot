
import 'dotenv/config'
import { Client, GatewayIntentBits, Partials, Events, REST, Routes, SlashCommandBuilder } from 'discord.js'
import Database from 'better-sqlite3'
import Fuse from 'fuse.js'

if (!process.env.DISCORD_TOKEN || !process.env.GUILD_ID) {
  console.error('❌ Missing DISCORD_TOKEN or GUILD_ID in .env'); process.exit(1)
}

const db = new Database('bot.db')
db.pragma('journal_mode = WAL')
db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_id TEXT UNIQUE,
  points INTEGER DEFAULT 0,
  last_message_at INTEGER
);
CREATE TABLE IF NOT EXISTS messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_message_id TEXT UNIQUE,
  channel_id TEXT,
  author_id TEXT,
  content TEXT,
  created_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_messages_ch_time ON messages(channel_id, created_at);
`)

const commands = [
  new SlashCommandBuilder().setName('points')
    .setDescription('查看積分或管理')
    .addSubcommand(s => s.setName('me').setDescription('查看我的積分'))
    .addSubcommand(s => s.setName('add').setDescription('給成員加分')
      .addUserOption(o => o.setName('user').setDescription('成員').setRequired(true))
      .addIntegerOption(o => o.setName('value').setDescription('分值').setRequired(true))
    ).toJSON(),
  new SlashCommandBuilder().setName('leaderboard').setDescription('查看積分排行榜').toJSON(),
  new SlashCommandBuilder().setName('search').setDescription('模糊搜尋最近消息')
    .addStringOption(o => o.setName('q').setDescription('關鍵詞').setRequired(true)).toJSON(),
]
const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN)
try {
  const app = await rest.get(Routes.oauth2CurrentApplication())
  await rest.put(Routes.applicationGuildCommands(app.id, process.env.GUILD_ID), { body: commands })
  console.log('✅ Slash commands registered to guild.')
} catch (e) {
  console.error('Failed registering slash commands:', e)
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
})

const upsertUser = db.prepare(`INSERT INTO users(discord_id, points) VALUES(?, 0) ON CONFLICT(discord_id) DO NOTHING`)
const addPoints = db.prepare(`UPDATE users SET points = points + ? WHERE discord_id = ?`)
const getPoints = db.prepare(`SELECT points FROM users WHERE discord_id = ?`)
const topUsers = db.prepare(`SELECT discord_id, points FROM users ORDER BY points DESC LIMIT 10`)
const insertMsg = db.prepare(`
INSERT OR IGNORE INTO messages(discord_message_id, channel_id, author_id, content, created_at)
VALUES(?,?,?,?,?)
`)

const lastScoreTime = new Map()

client.on(Events.MessageCreate, async (msg) => {
  if (msg.author.bot || !msg.guildId) return
  upsertUser.run(msg.author.id)
  insertMsg.run(msg.id, msg.channelId, msg.author.id, msg.content || '', Date.now())
  const now = Date.now(), key = `${msg.author.id}:${msg.channelId}`, last = lastScoreTime.get(key) || 0
  if (now - last > 30_000) { addPoints.run(1, msg.author.id); lastScoreTime.set(key, now) }
})

client.on(Events.InteractionCreate, async (itx) => {
  if (!itx.isChatInputCommand()) return
  if (itx.commandName === 'points') {
    const sub = itx.options.getSubcommand()
    if (sub === 'me') {
      upsertUser.run(itx.user.id)
      const row = getPoints.get(itx.user.id)
      return itx.reply(`你的積分：**${row?.points ?? 0}**`)
    }
    if (sub === 'add') {
      const user = itx.options.getUser('user', true)
      const value = itx.options.getInteger('value', true)
      upsertUser.run(user.id)
      addPoints.run(value, user.id)
      return itx.reply(`已為 ${user} 增加 ${value} 分！`)
    }
  }
  if (itx.commandName === 'leaderboard') {
    const rows = topUsers.all()
    const text = rows.map((r, i) => `${i + 1}. <@${r.discord_id}> — ${r.points}`).join('\n')
    return itx.reply({ content: `🏆 排行榜\n${text || '暫無數據'}` })
  }
  if (itx.commandName === 'search') {
    const q = itx.options.getString('q', true)
    const msgs = db.prepare('SELECT content, author_id FROM messages ORDER BY id DESC LIMIT 2000').all()
    const fuse = new Fuse(msgs, { keys: ['content'], threshold: 0.35, minMatchCharLength: 2 })
    const res = fuse.search(q).slice(0, 5)
    if (!res.length) return itx.reply(`沒有找到和「${q}」相關的內容。`)
    const lines = res.map(x => `• <@${x.item.author_id}>：${(x.item.content || '(圖片/附件)').slice(0, 120)}`)
    return itx.reply({ content: `🔎 結果：\n${lines.join('\n')}` })
  }
})
client.once(Events.ClientReady, () => console.log(`🤖 Logged in as ${client.user.tag}`))
client.login(process.env.DISCORD_TOKEN)
