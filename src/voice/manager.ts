import {
  joinVoiceChannel,
  VoiceConnection,
  VoiceConnectionStatus,
  entersState,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  EndBehaviorType,
} from '@discordjs/voice';
import { Readable } from 'node:stream';
import type { VoiceBasedChannel } from 'discord.js';
import { createLogger } from '../logger.js';

const log = createLogger('voice');

const connections = new Map<string, VoiceConnection>();
const players = new Map<string, ReturnType<typeof createAudioPlayer>>();

const MAX_RECONNECT_ATTEMPTS = 5;
const RECONNECT_BASE_DELAY_MS = 1000;

export async function joinChannel(channel: VoiceBasedChannel): Promise<VoiceConnection> {
  const existing = connections.get(channel.guild.id);
  if (existing) return existing;

  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfDeaf: false,
  });

  const player = createAudioPlayer();
  connection.subscribe(player);
  players.set(channel.guild.id, player);

  // Audio player error handling
  player.on('error', (error) => {
    log.error({ err: error, guild: channel.guild.id }, 'Audio player error');
  });

  player.on(AudioPlayerStatus.Idle, () => {
    log.debug({ guild: channel.guild.id }, 'Audio player idle');
  });

  // Voice connection resilience
  setupReconnection(connection, channel.guild.id);

  // Speech detection
  connection.receiver.speaking.on('start', (userId) => {
    log.debug({ userId, guild: channel.guild.id }, 'User started speaking');

    const stream = connection.receiver.subscribe(userId, {
      end: { behavior: EndBehaviorType.AfterSilence, duration: 1500 },
    });

    const chunks: Buffer[] = [];
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('end', () => {
      const pcm = Buffer.concat(chunks);
      log.info({ userId, guild: channel.guild.id, bytes: pcm.length }, 'User finished speaking');

      // TODO: STT → LLM → TTS pipeline
      // 1. Decode Opus → PCM
      // 2. Send PCM to STT (Whisper, Deepgram, etc.)
      // 3. Send text to LLM / Nebu backend
      // 4. Receive response text
      // 5. TTS → audio
      // 6. playAudio() to speak in channel
    });

    stream.on('error', (error) => {
      log.error({ err: error, userId, guild: channel.guild.id }, 'Audio stream error');
    });
  });

  try {
    await entersState(connection, VoiceConnectionStatus.Ready, 10_000);
    connections.set(channel.guild.id, connection);
    log.info({ guild: channel.guild.id, channel: channel.id, channelName: channel.name }, 'Connected to voice channel');
    return connection;
  } catch {
    connection.destroy();
    throw new Error('No se pudo conectar al canal de voz (timeout)');
  }
}

function setupReconnection(connection: VoiceConnection, guildId: string) {
  let reconnectAttempts = 0;

  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      log.error({ guild: guildId, attempts: reconnectAttempts }, 'Max reconnection attempts reached, destroying connection');
      connection.destroy();
      connections.delete(guildId);
      players.delete(guildId);
      return;
    }

    reconnectAttempts++;
    const delay = RECONNECT_BASE_DELAY_MS * Math.pow(2, reconnectAttempts - 1) + Math.random() * 500;
    log.warn({ guild: guildId, attempt: reconnectAttempts, delayMs: Math.round(delay) }, 'Voice disconnected, attempting reconnection');

    try {
      // Try to rejoin first (Discord may have moved channels)
      await Promise.race([
        entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
        entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
      ]);
      // If we get Signalling or Connecting, wait for Ready
      await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
      reconnectAttempts = 0;
      log.info({ guild: guildId }, 'Voice reconnected successfully');
    } catch {
      // If that fails, the connection is likely dead
      log.error({ guild: guildId }, 'Reconnection failed');
      if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        connection.destroy();
        connections.delete(guildId);
        players.delete(guildId);
      }
    }
  });

  connection.on(VoiceConnectionStatus.Ready, () => {
    reconnectAttempts = 0;
  });

  connection.on(VoiceConnectionStatus.Destroyed, () => {
    log.info({ guild: guildId }, 'Voice connection destroyed');
    connections.delete(guildId);
    players.delete(guildId);
  });
}

export function leaveChannel(guildId: string): boolean {
  const connection = connections.get(guildId);
  if (!connection) return false;

  connection.destroy();
  connections.delete(guildId);
  players.delete(guildId);
  log.info({ guild: guildId }, 'Left voice channel');
  return true;
}

export function leaveAllChannels() {
  for (const [guildId, connection] of connections) {
    connection.destroy();
    log.info({ guild: guildId }, 'Left voice channel (shutdown)');
  }
  connections.clear();
  players.clear();
}

export function playAudio(guildId: string, audioBuffer: Buffer) {
  const player = players.get(guildId);
  if (!player) return;

  const resource = createAudioResource(Readable.from(audioBuffer));
  player.play(resource);
  log.debug({ guild: guildId, bytes: audioBuffer.length }, 'Playing audio');
}

export function isConnected(guildId: string): boolean {
  return connections.has(guildId);
}

export function getConnection(guildId: string) {
  return connections.get(guildId);
}

export function getActiveConnectionCount(): number {
  return connections.size;
}
