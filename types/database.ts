export type MembershipType = 'free' | 'moofzone_plus' | 'moofone';

export interface Profile {
  id: string;
  username: string;
  full_name?: string;
  avatar_url?: string;
  bio?: string;
  membership: MembershipType;
  verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Zone {
  id: string;
  name: string;
  icon?: string;
  description?: string;
  color?: string;
  is_default: boolean;
  created_by?: string;
  created_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  zone_id: string;
  caption?: string;
  image_url?: string;
  video_url?: string;
  location?: string;
  likes_count: number;
  comments_count: number;
  bookmarks_count?: number;
  created_at: string;
  updated_at?: string;
  // Joined data
  profiles?: Profile;
  zones?: Zone;
  is_liked?: boolean;
  is_bookmarked?: boolean;
}

export interface Story {
  id: string;
  user_id: string;
  zone_id?: string;
  media_url: string;
  media_type: 'image' | 'video';
  expires_at: string;
  views_count: number;
  created_at: string;
  // Joined data
  profiles?: Profile;
  zones?: Zone;
  is_viewed?: boolean;
}

export interface Like {
  id: string;
  user_id: string;
  post_id: string;
  created_at: string;
}

export interface Comment {
  id: string;
  user_id: string;
  post_id: string;
  parent_comment_id?: string;
  content: string;
  likes_count: number;
  created_at: string;
  updated_at: string;
  // Joined data
  profiles?: Profile;
}

export interface Friendship {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface StoryView {
  id: string;
  story_id: string;
  viewer_id: string;
  created_at: string;
}

export interface Bookmark {
  id: string;
  user_id: string;
  post_id: string;
  created_at: string;
}
