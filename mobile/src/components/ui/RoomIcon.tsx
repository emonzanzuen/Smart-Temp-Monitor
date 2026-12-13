import React from 'react';
import { BookOpen, Monitor, Server, Thermometer } from 'lucide-react-native';

export type RoomIconKey = 'thermometer' | 'monitor' | 'server' | 'book';

export function inferRoomIcon(roomName: string): RoomIconKey {
  const lower = roomName.toLowerCase();
  if (/\b(lab|komputer|pc|rpl|tkj)\b/.test(lower)) return 'monitor';
  if (/\b(server|rak|network|jaringan)\b/.test(lower)) return 'server';
  if (/\b(kelas|ruang belajar|studio)\b/.test(lower)) return 'book';
  return 'thermometer';
}

interface RoomIconProps {
  icon: RoomIconKey;
  size?: number;
  color: string;
  strokeWidth?: number;
}

export function RoomIcon({
  icon,
  size = 20,
  color,
  strokeWidth = 2.1,
}: RoomIconProps) {
  if (icon === 'monitor') {
    return <Monitor size={size} color={color} strokeWidth={strokeWidth} />;
  }
  if (icon === 'server') {
    return <Server size={size} color={color} strokeWidth={strokeWidth} />;
  }
  if (icon === 'book') {
    return <BookOpen size={size} color={color} strokeWidth={strokeWidth} />;
  }
  return <Thermometer size={size} color={color} strokeWidth={strokeWidth} />;
}
