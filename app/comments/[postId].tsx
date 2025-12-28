import { View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, Animated, Modal, Pressable, Alert, Keyboard, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Feather, FontAwesome } from '@expo/vector-icons';
import { UserAvatar } from '@/components/user-avatar';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import * as Localization from 'expo-localization';

interface Comment {
  id: string;
  text: string;
  created_at: string;
  user_id: string;
  parent_comment_id?: string;
  likes_count: number;
  is_liked?: boolean;
  is_first_comment?: boolean;
  is_second_comment?: boolean;
  is_third_comment?: boolean;
  is_liked_by_post_owner?: boolean;
  profiles: {
    username: string;
    avatar_url: string;
    verified: boolean;
  };
  isTranslated?: boolean;
  translatedText?: string;
  isTranslating?: boolean;
}

export default function CommentsScreen() {
  const { postId } = useLocalSearchParams();
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [totalCommentCount, setTotalCommentCount] = useState(0);
  const [showFirstCommentAnimation, setShowFirstCommentAnimation] = useState(false);
  const [celebrationMedalType, setCelebrationMedalType] = useState<'gold' | 'silver' | 'bronze'>('gold');
  const [postOwnerId, setPostOwnerId] = useState<string | null>(null);
  const [postOwnerProfile, setPostOwnerProfile] = useState<{ username: string; avatar_url?: string } | null>(null);
  const [showActionSheet, setShowActionSheet] = useState(false);
  const [selectedComment, setSelectedComment] = useState<Comment | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportStep, setReportStep] = useState<'reason' | 'details'>('reason');
  const [selectedReportReason, setSelectedReportReason] = useState<string | null>(null);
  const [reportDescription, setReportDescription] = useState('');

  // Animation values
  const celebrationScale = useRef(new Animated.Value(0)).current;
  const celebrationOpacity = useRef(new Animated.Value(0)).current;
  const celebrationRotate = useRef(new Animated.Value(0)).current;
  const flashOpacity = useRef(new Animated.Value(0)).current;
  const ringScale = useRef(new Animated.Value(0)).current;
  const ringOpacity = useRef(new Animated.Value(1)).current;
  const confettiAnimations = useRef(
    Array.from({ length: 50 }, () => ({
      translateY: new Animated.Value(0),
      translateX: new Animated.Value(0),
      rotate: new Animated.Value(0),
      opacity: new Animated.Value(0),
      scale: new Animated.Value(0),
    }))
  ).current;

  useEffect(() => {
    fetchComments();
    getCurrentUser();
  }, [postId]);

  async function getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    setCurrentUserId(user?.id || null);
  }

  async function fetchComments() {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      // Fetch post to get owner info
      const { data: postData } = await supabase
        .from('posts')
        .select('user_id, profiles(username, avatar_url)')
        .eq('id', postId)
        .single();

      if (postData) {
        setPostOwnerId(postData.user_id);
        setPostOwnerProfile(postData.profiles as any);
        console.log('Post owner ID:', postData.user_id);
        console.log('Post owner profile:', postData.profiles);
      }

      // Fetch comments
      const { data, error } = await supabase
        .from('comments')
        .select(`
          *,
          profiles (username, avatar_url, verified)
        `)
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Get total comment count from database
      const { count } = await supabase
        .from('comments')
        .select('*', { count: 'exact', head: true })
        .eq('post_id', postId);

      setTotalCommentCount(count || 0);

      // Check which comments the user has liked
      if (user && data) {
        const commentIds = data.map(c => c.id);
        const { data: likes } = await supabase
          .from('comment_likes')
          .select('comment_id')
          .eq('user_id', user.id)
          .in('comment_id', commentIds);

        const likedCommentIds = new Set(likes?.map(l => l.comment_id) || []);

        // Check which comments the post owner has liked
        let postOwnerLikedCommentIds = new Set<string>();
        if (postData?.user_id) {
          const { data: postOwnerLikes } = await supabase
            .from('comment_likes')
            .select('comment_id')
            .eq('user_id', postData.user_id)
            .in('comment_id', commentIds);

          postOwnerLikedCommentIds = new Set(postOwnerLikes?.map(l => l.comment_id) || []);
          console.log('Post owner liked comments:', Array.from(postOwnerLikedCommentIds));
          console.log('All comment IDs:', commentIds);
        }

        // Find the top 3 comments by different users (earliest created_at)
        const sortedComments = [...data].sort((a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );

        const topThreeUserIds: string[] = [];
        const firstComment = sortedComments.find(c => {
          if (!topThreeUserIds.includes(c.user_id)) {
            topThreeUserIds.push(c.user_id);
            return true;
          }
          return false;
        }) || null;

        const secondComment = sortedComments.find(c => {
          if (!topThreeUserIds.includes(c.user_id)) {
            topThreeUserIds.push(c.user_id);
            return true;
          }
          return false;
        }) || null;

        const thirdComment = sortedComments.find(c => {
          if (!topThreeUserIds.includes(c.user_id)) {
            topThreeUserIds.push(c.user_id);
            return true;
          }
          return false;
        }) || null;

        const commentsWithLikes = data.map(comment => ({
          ...comment,
          is_liked: likedCommentIds.has(comment.id),
          is_first_comment: firstComment ? comment.id === firstComment.id : false,
          is_second_comment: secondComment ? comment.id === secondComment.id : false,
          is_third_comment: thirdComment ? comment.id === thirdComment.id : false,
          is_liked_by_post_owner: postOwnerLikedCommentIds.has(comment.id),
        }));

        // Organize comments into threads (parent comments with their replies)
        const parentComments = commentsWithLikes.filter(c => !c.parent_comment_id);
        const threadedComments: Comment[] = [];

        // Recursively add all nested replies
        function addCommentAndReplies(comment: Comment) {
          threadedComments.push(comment);
          // Find all direct replies to this comment
          const replies = commentsWithLikes.filter(c => c.parent_comment_id === comment.id);
          // Recursively add each reply and its nested replies
          replies.forEach(reply => addCommentAndReplies(reply));
        }

        // Start with parent comments
        parentComments.forEach(parent => addCommentAndReplies(parent));

        setComments(threadedComments);
      } else {
        setComments(data || []);
      }
    } catch (error) {
      console.error('Error fetching comments:', error);
    } finally {
      setLoading(false);
    }
  }

  function triggerMedalAnimation(medalType: 'gold' | 'silver' | 'bronze') {
    setCelebrationMedalType(medalType);
    setShowFirstCommentAnimation(true);

    // EXPLOSIVE flash effect - instant bright flash
    Animated.sequence([
      Animated.timing(flashOpacity, {
        toValue: 0.5,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(flashOpacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();

    // Multiple FAST expanding shockwave rings
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(ringScale, {
            toValue: 4,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
        Animated.delay(100),
        Animated.timing(ringScale, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.timing(ringOpacity, {
          toValue: 1,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
      { iterations: 4 }
    ).start();

    // Badge ZOOMS in with explosive entrance + wild rotation
    Animated.sequence([
      Animated.parallel([
        Animated.spring(celebrationScale, {
          toValue: 1.3,
          useNativeDriver: true,
          tension: 100,
          friction: 4,
          velocity: 10,
        }),
        Animated.timing(celebrationOpacity, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.spring(celebrationRotate, {
          toValue: 2,
          useNativeDriver: true,
          tension: 80,
          friction: 5,
          velocity: 5,
        }),
      ]),
      Animated.spring(celebrationScale, {
        toValue: 1,
        useNativeDriver: true,
        tension: 150,
        friction: 8,
      }),
      Animated.delay(1500),
      Animated.parallel([
        Animated.timing(celebrationScale, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(celebrationOpacity, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      setShowFirstCommentAnimation(false);
      celebrationRotate.setValue(0);
    });

    // MASSIVE particle explosion - 50 particles flying FAST
    confettiAnimations.forEach((anim, index) => {
      const angle = (index / 50) * Math.PI * 2;
      const velocity = 250 + Math.random() * 200;
      const randomX = Math.cos(angle) * velocity;
      const randomY = Math.sin(angle) * velocity - 200;
      const delay = Math.random() * 80;

      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.spring(anim.scale, {
            toValue: 1.2,
            useNativeDriver: true,
            tension: 120,
            friction: 3,
          }),
          Animated.timing(anim.opacity, {
            toValue: 1,
            duration: 80,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(anim.translateY, {
            toValue: randomY,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(anim.translateX, {
            toValue: randomX,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(anim.rotate, {
            toValue: (Math.random() - 0.5) * 720,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.delay(500),
            Animated.timing(anim.opacity, {
              toValue: 0,
              duration: 500,
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]).start(() => {
        // Reset
        anim.translateY.setValue(0);
        anim.translateX.setValue(0);
        anim.rotate.setValue(0);
        anim.opacity.setValue(0);
        anim.scale.setValue(0);
      });
    });
  }

  async function updateMedalStats(userId: string, medalType: 'gold' | 'silver' | 'bronze', increment: boolean = true) {
    try {
      const columnName = medalType === 'gold' ? 'gold_medals' : medalType === 'silver' ? 'silver_medals' : 'bronze_medals';

      // Increment or decrement the medal count
      const { error } = await supabase.rpc(increment ? 'increment_medal' : 'decrement_medal', {
        user_id: userId,
        medal_column: columnName
      });

      if (error) {
        // If RPC doesn't exist, fallback to manual update
        const { data: profile } = await supabase
          .from('profiles')
          .select('gold_medals, silver_medals, bronze_medals')
          .eq('id', userId)
          .single();

        if (profile) {
          const currentCount = (profile as any)[columnName] || 0;
          const newCount = increment ? currentCount + 1 : Math.max(0, currentCount - 1);
          await supabase
            .from('profiles')
            .update({ [columnName]: newCount })
            .eq('id', userId);
        }
      }
    } catch (error) {
      console.error('Error updating medal stats:', error);
    }
  }

  async function handleSubmitComment() {
    if (!newComment.trim()) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const insertData: any = {
        post_id: postId,
        user_id: user.id,
        text: newComment.trim(),
      };

      // Add parent_comment_id if replying
      if (replyingTo) {
        insertData.parent_comment_id = replyingTo;
      }

      const { data: newCommentData, error } = await supabase
        .from('comments')
        .insert(insertData)
        .select()
        .single();

      if (error) {
        throw error;
      }

      // After inserting, check if this comment earned a medal
      if (newCommentData && !replyingTo) {
        // Only count top-level comments (not replies)
        // Fetch all comments for this post to determine position
        const { data: allComments } = await supabase
          .from('comments')
          .select('id, user_id, created_at, parent_comment_id')
          .eq('post_id', postId)
          .is('parent_comment_id', null)
          .order('created_at', { ascending: true });

        if (allComments && allComments.length > 0) {
          // Find top 3 unique users
          const topThreeUserIds: string[] = [];
          const userPositions: { [userId: string]: number } = {};

          allComments.forEach(comment => {
            if (!topThreeUserIds.includes(comment.user_id) && topThreeUserIds.length < 3) {
              topThreeUserIds.push(comment.user_id);
              userPositions[comment.user_id] = topThreeUserIds.length;
            }
          });

          // Check if current user earned a medal
          const position = userPositions[user.id];

          // Only award medal and show animation if this is the FIRST time getting this position
          // Check if user already had a comment on this post before this one
          const userPreviousComments = allComments.filter(c =>
            c.user_id === user.id && c.id !== newCommentData.id
          );

          console.log('Medal check:', {
            userId: user.id,
            position,
            totalComments: allComments.length,
            userPreviousComments: userPreviousComments.length,
            allUserComments: allComments.filter(c => c.user_id === user.id).map(c => c.id),
            newCommentId: newCommentData.id
          });

          // Only award medal if this is the user's first comment on this post
          if (userPreviousComments.length === 0 && position) {
            console.log('Awarding medal! Position:', position);
            if (position === 1) {
              await updateMedalStats(user.id, 'gold');
              triggerMedalAnimation('gold');
            } else if (position === 2) {
              await updateMedalStats(user.id, 'silver');
              triggerMedalAnimation('silver');
            } else if (position === 3) {
              await updateMedalStats(user.id, 'bronze');
              triggerMedalAnimation('bronze');
            }
          } else {
            console.log('No medal awarded - user already has comments on this post');
          }
        }
      }

      setNewComment('');
      setReplyingTo(null);
      fetchComments();
    } catch (error) {
      console.error('Error posting comment:', error);
    }
  }

  async function handleCommentLike(commentId: string) {
    const comment = comments.find(c => c.id === commentId);
    if (!comment) return;

    const newLikedState = !comment.is_liked;
    const newLikesCount = comment.likes_count + (newLikedState ? 1 : -1);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      console.log('Liking comment:', commentId);
      console.log('New liked state:', newLikedState);
      console.log('User ID:', user.id);

      // Optimistic update - update both is_liked and is_liked_by_post_owner immediately
      const isPostOwner = user.id === postOwnerId;
      setComments(prev =>
        prev.map(c =>
          c.id === commentId
            ? {
                ...c,
                is_liked: newLikedState,
                likes_count: newLikesCount,
                is_liked_by_post_owner: isPostOwner ? newLikedState : c.is_liked_by_post_owner
              }
            : c
        )
      );

      if (newLikedState) {
        console.log('Inserting comment like into database...');
        const { data, error } = await supabase
          .from('comment_likes')
          .insert({ user_id: user.id, comment_id: commentId });

        if (error) {
          console.error('Insert error:', error);
          throw error;
        }
        console.log('Insert successful:', data);
      } else {
        console.log('Deleting comment like from database...');
        const { error } = await supabase
          .from('comment_likes')
          .delete()
          .eq('user_id', user.id)
          .eq('comment_id', commentId);

        if (error) {
          console.error('Delete error:', error);
          throw error;
        }
        console.log('Delete successful');
      }
    } catch (error) {
      console.error('Error toggling comment like:', error);
      // Revert on error
      setComments(prev =>
        prev.map(c =>
          c.id === commentId
            ? { ...c, is_liked: !newLikedState, likes_count: comment.likes_count, is_liked_by_post_owner: comment.is_liked_by_post_owner }
            : c
        )
      );
    }
  }

  function handleDeleteComment(commentId: string) {
    const commentToDelete = comments.find(c => c.id === commentId);
    const repliesToDelete = comments.filter(c => c.parent_comment_id === commentId);
    const totalToDelete = 1 + repliesToDelete.length;

    const message = totalToDelete > 1
      ? `Are you sure you want to delete this comment and ${repliesToDelete.length} ${repliesToDelete.length === 1 ? 'reply' : 'replies'}?`
      : 'Are you sure you want to delete this comment?';

    Alert.alert(
      'Delete Comment',
      message,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Save current state for rollback
              const previousComments = comments;
              const previousCount = totalCommentCount;

              // Check if the comment had a medal before deleting
              const hadMedal = commentToDelete && (
                commentToDelete.is_first_comment ||
                commentToDelete.is_second_comment ||
                commentToDelete.is_third_comment
              );

              const medalType = commentToDelete?.is_first_comment ? 'gold' :
                               commentToDelete?.is_second_comment ? 'silver' :
                               commentToDelete?.is_third_comment ? 'bronze' : null;

              // Optimistically remove from UI immediately
              setComments(prev => prev.filter(c => c.id !== commentId && c.parent_comment_id !== commentId));
              setTotalCommentCount(prev => prev - totalToDelete);

              // First, delete all replies to this comment
              if (repliesToDelete.length > 0) {
                const replyIds = repliesToDelete.map(r => r.id);
                const { error: replyError } = await supabase
                  .from('comments')
                  .delete()
                  .in('id', replyIds);

                if (replyError) {
                  // Revert on error
                  setComments(previousComments);
                  setTotalCommentCount(previousCount);
                  throw replyError;
                }
              }

              // Then delete the parent comment
              const { error } = await supabase
                .from('comments')
                .delete()
                .eq('id', commentId);

              if (error) {
                // Revert on error
                setComments(previousComments);
                setTotalCommentCount(previousCount);
                throw error;
              }

              // If the comment had a medal, decrement the user's medal count
              if (hadMedal && medalType && commentToDelete) {
                await updateMedalStats(commentToDelete.user_id, medalType, false);
              }
            } catch (error) {
              console.error('Error deleting comment:', error);
            }
          },
        },
      ]
    );
  }

  function handleLongPress(comment: Comment) {
    console.log('Long press detected on comment:', comment.id);

    // Trigger haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    setSelectedComment(comment);
    setShowActionSheet(true);
  }

  async function handleEditComment() {
    if (!editingCommentId || !editText.trim()) return;

    try {
      const { error } = await supabase
        .from('comments')
        .update({ text: editText.trim() })
        .eq('id', editingCommentId);

      if (error) throw error;

      setEditingCommentId(null);
      setEditText('');
      fetchComments();
    } catch (error) {
      console.error('Error editing comment:', error);
    }
  }

  function handleReasonSelected(reasonId: string) {
    setSelectedReportReason(reasonId);
    setReportStep('details');
  }

  function handleBackToReasons() {
    setReportStep('reason');
  }

  async function handleSubmitReport() {
    if (!selectedComment || !selectedReportReason) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Combine reason and description for the reason field
      const fullReason = reportDescription.trim()
        ? `${selectedReportReason}: ${reportDescription.trim()}`
        : selectedReportReason;

      // Insert report into database
      const { error } = await supabase
        .from('comment_reports')
        .insert({
          comment_id: selectedComment.id,
          reported_by: user.id,
          reason: fullReason,
        });

      if (error) throw error;

      // Reset and close
      setShowReportModal(false);
      setReportStep('reason');
      setSelectedReportReason(null);
      setReportDescription('');

      Alert.alert('Report Submitted', 'Thank you for reporting this comment. We will review it shortly.');
    } catch (error) {
      console.error('Error reporting comment:', error);
      Alert.alert('Error', 'Failed to submit report. Please try again.');
    }
  }

  const reportReasons = [
    { id: 'spam', label: 'Spam', icon: 'alert-circle' },
    { id: 'harassment', label: 'Harassment or bullying', icon: 'user-x' },
    { id: 'hate_speech', label: 'Hate speech', icon: 'alert-triangle' },
    { id: 'violence', label: 'Violence or threats', icon: 'shield-off' },
    { id: 'inappropriate', label: 'Inappropriate content', icon: 'eye-off' },
    { id: 'misinformation', label: 'Misinformation', icon: 'info' },
    { id: 'other', label: 'Other', icon: 'more-horizontal' },
  ];

  function getTimeAgo(dateString: string): string {
    const now = new Date();
    const commentDate = new Date(dateString);
    const diffMs = now.getTime() - commentDate.getTime();

    if (diffMs < 0) return 'just now';

    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return 'just now';
    if (diffMinutes < 60) return `${diffMinutes}m`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays < 7) return `${diffDays}d`;
    return commentDate.toLocaleDateString();
  }

  async function handleTranslateComment(commentId: string) {
    const comment = comments.find(c => c.id === commentId);
    if (!comment || comment.isTranslating || !comment.text) return;

    // Toggle back to original if already translated
    if (comment.isTranslated) {
      setComments(prev =>
        prev.map(c =>
          c.id === commentId ? { ...c, isTranslated: false } : c
        )
      );
      return;
    }

    // Set translating state
    setComments(prev =>
      prev.map(c =>
        c.id === commentId ? { ...c, isTranslating: true } : c
      )
    );

    try {
      // Get device language
      const deviceLocale = Localization.getLocales()[0];
      const targetLang = deviceLocale.languageCode || 'en';

      console.log('Translating to:', targetLang);
      console.log('Original text:', comment.text);

      // Use Google Translate API (unofficial, free)
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(comment.text)}`;

      const response = await fetch(url);

      console.log('Response status:', response.status);
      const data = await response.json();
      console.log('Translation response:', data);

      // Google Translate returns an array structure: [[[translated_text, original_text, ...]]]
      if (data && data[0] && data[0][0] && data[0][0][0]) {
        const translatedText = data[0].map((item: any) => item[0]).join('');

        // Check if translation is actually different from original
        if (translatedText !== comment.text && translatedText.length > 0) {
          setComments(prev =>
            prev.map(c =>
              c.id === commentId
                ? { ...c, translatedText, isTranslated: true, isTranslating: false }
                : c
            )
          );
          console.log('Translation successful:', translatedText);
        } else {
          console.log('Translation same as original, skipping');
          setComments(prev =>
            prev.map(c =>
              c.id === commentId ? { ...c, isTranslating: false } : c
            )
          );
        }
      } else {
        console.error('No translation found in response:', data);
        setComments(prev =>
          prev.map(c =>
            c.id === commentId ? { ...c, isTranslating: false } : c
          )
        );
      }
    } catch (error) {
      console.error('Translation error:', error);
      setComments(prev =>
        prev.map(c =>
          c.id === commentId ? { ...c, isTranslating: false } : c
        )
      );
    }
  }

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* First Comment Animation */}
        {showFirstCommentAnimation && (
          <View style={styles.animationOverlay} pointerEvents="none">
            {/* Subtle background dimming */}
            <Animated.View
              style={[
                styles.backgroundDim,
                { opacity: flashOpacity }
              ]}
            />

            {/* Single expanding ring */}
            <Animated.View
              style={[
                styles.expandingRing,
                {
                  transform: [{ scale: ringScale }],
                  opacity: ringOpacity,
                }
              ]}
            />

            {/* EXPLOSIVE confetti particles */}
            {confettiAnimations.map((anim, index) => {
              const colors = ['#667eea', '#8b9dff', '#4f63d7', '#a5b4ff', '#667eea'];
              const color = colors[index % colors.length];
              const size = 8 + Math.random() * 4;

              return (
                <Animated.View
                  key={index}
                  style={[
                    styles.confetti,
                    {
                      backgroundColor: color,
                      borderRadius: size / 2,
                      width: size,
                      height: size,
                      transform: [
                        { scale: anim.scale },
                        { translateY: anim.translateY },
                        { translateX: anim.translateX },
                        { rotate: anim.rotate.interpolate({
                          inputRange: [0, 360],
                          outputRange: ['0deg', '360deg'],
                        })},
                      ],
                      opacity: anim.opacity,
                    },
                  ]}
                />
              );
            })}

            {/* EXPLOSIVE celebration badge */}
            <Animated.View
              style={[
                styles.celebrationBadge,
                {
                  transform: [
                    { scale: celebrationScale },
                    { rotate: celebrationRotate.interpolate({
                      inputRange: [0, 1, 2],
                      outputRange: ['0deg', '-30deg', '0deg'],
                    })},
                  ],
                  opacity: celebrationOpacity,
                },
              ]}
            >
              <View style={[
                styles.celebrationMedal,
                {
                  backgroundColor: celebrationMedalType === 'gold' ? '#FFD700' :
                                 celebrationMedalType === 'silver' ? '#C0C0C0' : '#CD7F32',
                  shadowColor: celebrationMedalType === 'gold' ? '#FFD700' :
                             celebrationMedalType === 'silver' ? '#C0C0C0' : '#CD7F32',
                }
              ]}>
                <Text style={styles.celebrationMedalNumber}>
                  {celebrationMedalType === 'gold' ? '1' : celebrationMedalType === 'silver' ? '2' : '3'}
                </Text>
              </View>
              <Text style={styles.celebrationText}>
                {celebrationMedalType === 'gold' ? 'First Comment!' :
                 celebrationMedalType === 'silver' ? 'Second Comment!' : 'Third Comment!'}
              </Text>
            </Animated.View>
          </View>
        )}

        {/* Header */}
        <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="x" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Comments</Text>
          <Text style={styles.commentCount}>{totalCommentCount} {totalCommentCount === 1 ? 'comment' : 'comments'}</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* Comments List */}
      <FlatList
        data={comments}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.commentWrapper}>
            <Pressable
              onLongPress={() => handleLongPress(item)}
              delayLongPress={500}
              style={[
                styles.commentItem,
                item.parent_comment_id && styles.replyComment,
              ]}
            >
              {({ pressed }) => (
                <>
                  {pressed && <View style={styles.commentItemPressed} />}
                  {item.parent_comment_id && (
                    <View style={styles.replyConnector} />
                  )}
                  <UserAvatar
                    avatarUrl={item.profiles?.avatar_url}
                    username={item.profiles?.username}
                    userId={item.user_id}
                    size={item.parent_comment_id ? 32 : 40}
                  />
                  <View style={styles.commentContent}>
              {/* Show who this comment is replying to */}
              {item.parent_comment_id && (() => {
                const parentComment = comments.find(c => c.id === item.parent_comment_id);
                if (!parentComment) return null;

                // Truncate parent text to max 60 characters
                const parentTextPreview = parentComment.text.length > 60
                  ? parentComment.text.substring(0, 60) + '...'
                  : parentComment.text;

                return (
                  <View style={styles.replyingToIndicator}>
                    <Feather name="corner-up-left" size={12} color="#667eea" />
                    <View style={styles.replyingToContent}>
                      <Text style={styles.replyingToUsername}>
                        @{parentComment.profiles?.username}
                      </Text>
                      <Text style={styles.replyingToPreview} numberOfLines={1}>
                        {parentTextPreview}
                      </Text>
                    </View>
                  </View>
                );
              })()}
              <View style={styles.commentHeader}>
                <View style={styles.usernameRow}>
                  <Text style={styles.username}>@{item.profiles?.username || 'Unknown'}</Text>
                  {item.profiles?.verified && (
                    <View style={styles.verifiedBadge}>
                      <Feather name="check" size={7} color="#fff" />
                    </View>
                  )}
                  {item.is_first_comment && (
                    <View style={styles.firstCommentBadge}>
                      <Text style={styles.firstCommentText}>1</Text>
                    </View>
                  )}
                  {item.is_second_comment && (
                    <View style={styles.secondCommentBadge}>
                      <Text style={styles.secondCommentText}>2</Text>
                    </View>
                  )}
                  {item.is_third_comment && (
                    <View style={styles.thirdCommentBadge}>
                      <Text style={styles.thirdCommentText}>3</Text>
                    </View>
                  )}
                </View>
                <View style={styles.headerRight}>
                  <Text style={styles.timeAgo}>{getTimeAgo(item.created_at)}</Text>
                </View>
              </View>
              {editingCommentId === item.id ? (
                <View style={styles.editContainer}>
                  <TextInput
                    style={styles.editInput}
                    value={editText}
                    onChangeText={setEditText}
                    multiline
                    autoFocus
                  />
                  <View style={styles.editButtons}>
                    <TouchableOpacity onPress={() => setEditingCommentId(null)} style={styles.editCancelButton}>
                      <Text style={styles.editCancelText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleEditComment} style={styles.editSaveButton}>
                      <Text style={styles.editSaveText}>Save</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <Text style={styles.commentText}>
                  {item.isTranslated && item.translatedText ? item.translatedText : item.text}
                </Text>
              )}

              {/* Action Buttons */}
              <View style={styles.commentActions}>
                <View style={styles.leftActionButtons}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleCommentLike(item.id)}
                  >
                    <Feather
                      name="thumbs-up"
                      size={14}
                      color={item.is_liked ? "#667eea" : "#888"}
                    />
                    {item.likes_count > 0 && (
                      <Text style={[styles.actionText, item.is_liked && styles.actionTextActive]}>
                        {item.likes_count}
                      </Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => {
                      setReplyingTo(item.id);
                    }}
                  >
                    <Feather name="corner-up-left" size={14} color="#888" />
                    <Text style={styles.actionText}>Reply</Text>
                  </TouchableOpacity>

                  {item.is_liked_by_post_owner && postOwnerProfile && (
                    <View style={styles.postOwnerLikeIndicator}>
                      <UserAvatar
                        avatarUrl={postOwnerProfile.avatar_url}
                        username={postOwnerProfile.username}
                        userId={postOwnerId || undefined}
                        size={16}
                      />
                      <FontAwesome name="heart" size={10} color="#ff3b30" />
                    </View>
                  )}
                </View>
              </View>
            </View>
                </>
              )}
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <Text style={styles.emptyText}>Loading comments...</Text>
          ) : (
            <Text style={styles.emptyText}>No comments yet. Be the first to comment!</Text>
          )
        }
      />

      {/* Input Area */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {replyingTo && (
          <View style={styles.replyingToBar}>
            <Feather name="corner-up-left" size={16} color="#667eea" />
            <Text style={styles.replyingToText}>
              Replying to @{comments.find(c => c.id === replyingTo)?.profiles?.username}
            </Text>
            <TouchableOpacity onPress={() => setReplyingTo(null)}>
              <Feather name="x" size={18} color="#888" />
            </TouchableOpacity>
          </View>
        )}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder={replyingTo ? "Add a reply..." : "Add a comment..."}
            placeholderTextColor="#888"
            value={newComment}
            onChangeText={setNewComment}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            onPress={handleSubmitComment}
            style={[styles.sendButton, !newComment.trim() && styles.sendButtonDisabled]}
            disabled={!newComment.trim()}
          >
            <Feather name="send" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Custom Action Sheet Modal */}
      <Modal
        visible={showActionSheet}
        transparent
        animationType="fade"
        onRequestClose={() => setShowActionSheet(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowActionSheet(false)}
        >
          <BlurView intensity={20} style={styles.blurOverlay} />
          <Pressable style={styles.actionSheetContainer} onPress={(e) => e.stopPropagation()}>
            <View style={styles.actionSheet}>
              {selectedComment?.user_id === currentUserId ? (
                <>
                  {/* Own comment options */}
                  <TouchableOpacity
                    style={styles.actionSheetButton}
                    onPress={() => {
                      setShowActionSheet(false);
                      setEditingCommentId(selectedComment.id);
                      setEditText(selectedComment.text);
                    }}
                  >
                    <Feather name="edit-3" size={20} color="#667eea" />
                    <Text style={styles.actionSheetButtonText}>Edit Comment</Text>
                  </TouchableOpacity>

                  <View style={styles.actionSheetDivider} />

                  <TouchableOpacity
                    style={styles.actionSheetButton}
                    onPress={async () => {
                      setShowActionSheet(false);
                      await Clipboard.setStringAsync(selectedComment.text);
                    }}
                  >
                    <Feather name="copy" size={20} color="#667eea" />
                    <Text style={styles.actionSheetButtonText}>Copy</Text>
                  </TouchableOpacity>

                  <View style={styles.actionSheetDivider} />

                  <TouchableOpacity
                    style={styles.actionSheetButton}
                    onPress={() => {
                      setShowActionSheet(false);
                      handleDeleteComment(selectedComment.id);
                    }}
                  >
                    <Feather name="trash-2" size={20} color="#ff3b30" />
                    <Text style={[styles.actionSheetButtonText, styles.destructiveText]}>Delete Comment</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  {/* Other user's comment options */}
                  <TouchableOpacity
                    style={styles.actionSheetButton}
                    onPress={() => {
                      setShowActionSheet(false);
                      setShowReportModal(true);
                    }}
                  >
                    <Feather name="flag" size={20} color="#ff3b30" />
                    <Text style={[styles.actionSheetButtonText, styles.destructiveText]}>Report</Text>
                  </TouchableOpacity>

                  <View style={styles.actionSheetDivider} />

                  <TouchableOpacity
                    style={styles.actionSheetButton}
                    onPress={async () => {
                      setShowActionSheet(false);
                      await Clipboard.setStringAsync(selectedComment?.text || '');
                    }}
                  >
                    <Feather name="copy" size={20} color="#667eea" />
                    <Text style={styles.actionSheetButtonText}>Copy</Text>
                  </TouchableOpacity>

                  <View style={styles.actionSheetDivider} />

                  <TouchableOpacity
                    style={styles.actionSheetButton}
                    onPress={() => {
                      setShowActionSheet(false);
                      if (selectedComment) {
                        handleTranslateComment(selectedComment.id);
                      }
                    }}
                  >
                    <Feather name="globe" size={20} color="#667eea" />
                    <Text style={styles.actionSheetButtonText}>
                      {selectedComment?.isTranslated ? 'Show original' : 'Translate'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              <View style={styles.actionSheetDivider} />

              <TouchableOpacity
                style={styles.actionSheetButton}
                onPress={() => setShowActionSheet(false)}
              >
                <Feather name="x" size={20} color="#888" />
                <Text style={[styles.actionSheetButtonText, styles.cancelText]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Report Modal */}
      <Modal
        visible={showReportModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowReportModal(false);
          setReportStep('reason');
          setSelectedReportReason(null);
          setReportDescription('');
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => {
              Keyboard.dismiss();
              setShowReportModal(false);
              setReportStep('reason');
              setSelectedReportReason(null);
              setReportDescription('');
            }}
          >
            <BlurView intensity={20} style={styles.blurOverlay} />
            <Pressable
              style={styles.reportModalContent}
              onPress={(e) => {
                e.stopPropagation();
                Keyboard.dismiss();
              }}
            >
              <ScrollView
                style={styles.reportModal}
                contentContainerStyle={{ flexGrow: 1 }}
                keyboardShouldPersistTaps="handled"
              >
              {/* Header */}
              <View style={styles.reportModalHeader}>
                {reportStep === 'details' && (
                  <TouchableOpacity onPress={handleBackToReasons}>
                    <Feather name="arrow-left" size={24} color="#fff" />
                  </TouchableOpacity>
                )}
                {reportStep === 'reason' && <View style={{ width: 24 }} />}
                <Text style={styles.reportModalTitle}>
                  {reportStep === 'reason' ? 'Report Comment' : 'Additional Details'}
                </Text>
                <TouchableOpacity onPress={() => {
                  setShowReportModal(false);
                  setReportStep('reason');
                  setSelectedReportReason(null);
                  setReportDescription('');
                }}>
                  <Feather name="x" size={24} color="#888" />
                </TouchableOpacity>
              </View>

              {reportStep === 'reason' ? (
                <>
                  {/* Subtitle */}
                  <Text style={styles.reportModalSubtitle}>
                    Why are you reporting this comment?
                  </Text>

                  {/* Report Reasons */}
                  <View style={styles.reportReasonsList}>
                    {reportReasons.map((reason) => (
                      <TouchableOpacity
                        key={reason.id}
                        style={styles.reportReasonItem}
                        onPress={() => handleReasonSelected(reason.id)}
                      >
                        <Feather
                          name={reason.icon as any}
                          size={20}
                          color="#888"
                        />
                        <Text style={styles.reportReasonText}>
                          {reason.label}
                        </Text>
                        <Feather name="chevron-right" size={20} color="#666" />
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              ) : (
                <>
                  {/* Selected Reason Display */}
                  <View style={styles.selectedReasonContainer}>
                    <Text style={styles.selectedReasonLabel}>Reporting for:</Text>
                    <Text style={styles.selectedReasonText}>
                      {reportReasons.find(r => r.id === selectedReportReason)?.label}
                    </Text>
                  </View>

                  {/* Description Input */}
                  <View style={styles.reportDescriptionContainer}>
                    <Text style={styles.reportDescriptionLabel}>
                      Additional details (optional)
                    </Text>
                    <TextInput
                      style={styles.reportDescriptionInput}
                      placeholder="Provide more context about why you're reporting this..."
                      placeholderTextColor="#666"
                      value={reportDescription}
                      onChangeText={setReportDescription}
                      multiline
                      maxLength={500}
                      autoFocus
                    />
                    <Text style={styles.reportDescriptionCounter}>
                      {reportDescription.length}/500
                    </Text>
                  </View>

                  {/* Submit Button */}
                  <TouchableOpacity
                    style={styles.reportSubmitButton}
                    onPress={handleSubmitReport}
                  >
                    <Text style={styles.reportSubmitButtonText}>Submit Report</Text>
                  </TouchableOpacity>
                </>
              )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#2A2A2F',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleContainer: {
    alignItems: 'center',
    gap: 2,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  commentCount: {
    color: '#888',
    fontSize: 12,
    fontWeight: '500',
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  commentWrapper: {
    marginBottom: 20,
  },
  commentItem: {
    flexDirection: 'row',
    gap: 12,
    position: 'relative',
  },
  commentItemPressed: {
    position: 'absolute',
    top: -12,
    left: -12,
    right: -12,
    bottom: -12,
    backgroundColor: '#333',
    borderRadius: 30,
    zIndex: -1,
  },
  replyComment: {
    marginLeft: 52,
    position: 'relative',
  },
  replyConnector: {
    position: 'absolute',
    left: -40,
    top: 0,
    width: 28,
    height: 20,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#444',
    borderBottomLeftRadius: 30,
  },
  commentContent: {
    flex: 1,
    gap: 4,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  username: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  verifiedBadge: {
    width: 12,
    height: 12,
    borderRadius: 30,
    backgroundColor: '#4A9EFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  firstCommentBadge: {
    width: 18,
    height: 18,
    borderRadius: 30,
    backgroundColor: '#FFD700',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
    elevation: 4,
  },
  firstCommentText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '900',
  },
  secondCommentBadge: {
    width: 18,
    height: 18,
    borderRadius: 30,
    backgroundColor: '#C0C0C0',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#C0C0C0',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
    elevation: 4,
  },
  secondCommentText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '900',
  },
  thirdCommentBadge: {
    width: 18,
    height: 18,
    borderRadius: 30,
    backgroundColor: '#CD7F32',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#CD7F32',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
    elevation: 4,
  },
  thirdCommentText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '900',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeAgo: {
    color: '#888',
    fontSize: 12,
  },
  deleteButton: {
    padding: 4,
    marginLeft: 8,
  },
  commentText: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  commentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftActionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  actionText: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
  },
  actionTextActive: {
    color: '#667eea',
  },
  postOwnerLikeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 8,
  },
  emptyText: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 40,
  },
  replyingToBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#1F1F24',
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  replyingToText: {
    flex: 1,
    color: '#667eea',
    fontSize: 13,
    fontWeight: '600',
  },
  replyingToIndicator: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#2A2A2F',
    borderRadius: 30,
    borderLeftWidth: 2,
    borderLeftColor: '#667eea',
    maxWidth: '100%',
  },
  replyingToContent: {
    flex: 1,
    gap: 2,
  },
  replyingToUsername: {
    color: '#667eea',
    fontSize: 11,
    fontWeight: '600',
  },
  replyingToPreview: {
    color: '#888',
    fontSize: 11,
    fontStyle: 'italic',
  },
  replyingToIndicatorText: {
    color: '#667eea',
    fontSize: 12,
    fontWeight: '500',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 20,
    backgroundColor: '#2A2A2F',
    borderTopWidth: 1,
    borderTopColor: '#333',
    gap: 16,
    minHeight: 80,
  },
  input: {
    flex: 1,
    backgroundColor: '#2A2A2F',
    borderRadius: 30,
    paddingHorizontal: 20,
    paddingVertical: 14,
    color: '#fff',
    fontSize: 15,
    maxHeight: 120,
    minHeight: 48,
    borderWidth: 2,
    borderColor: '#1F1F24',
  },
  sendButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 30,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  animationOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backgroundDim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000',
  },
  expandingRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 30,
    borderWidth: 4,
    borderColor: '#667eea',
  },
  confetti: {
    position: 'absolute',
    top: '50%',
    left: '50%',
  },
  celebrationBadge: {
    backgroundColor: '#2A2A2F',
    paddingHorizontal: 32,
    paddingVertical: 24,
    borderRadius: 30,
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  celebrationMedal: {
    width: 80,
    height: 80,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  celebrationMedalNumber: {
    color: '#000',
    fontSize: 48,
    fontWeight: '900',
  },
  celebrationText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  editContainer: {
    marginTop: 8,
    gap: 12,
  },
  editInput: {
    backgroundColor: '#2A2A2F',
    borderRadius: 30,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#667eea',
    minHeight: 60,
  },
  editButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  editCancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 30,
    backgroundColor: '#2A2A2F',
  },
  editSaveButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 30,
    backgroundColor: '#667eea',
  },
  editCancelText: {
    color: '#888',
    fontSize: 14,
    fontWeight: '600',
  },
  editSaveText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  blurOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  actionSheetContainer: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  actionSheet: {
    backgroundColor: '#2A2A2F',
    borderRadius: 30,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  actionSheetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 16,
  },
  actionSheetButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  destructiveText: {
    color: '#ff3b30',
  },
  cancelText: {
    color: '#888',
  },
  actionSheetDivider: {
    height: 1,
    backgroundColor: '#444',
    marginHorizontal: 20,
  },
  reportModalContent: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingBottom: 0,
  },
  reportModal: {
    backgroundColor: '#2A2A2F',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingBottom: 50,
    maxHeight: '80%',
  },
  reportModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  reportModalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  reportModalSubtitle: {
    color: '#888',
    fontSize: 14,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  reportReasonsList: {
    paddingHorizontal: 20,
    gap: 8,
  },
  reportReasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 18,
    paddingHorizontal: 16,
    backgroundColor: '#1F1F24',
    borderRadius: 30,
  },
  reportReasonItemSelected: {
    borderColor: '#667eea',
    backgroundColor: 'rgba(102, 126, 234, 0.1)',
  },
  reportReasonText: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    fontWeight: '500',
  },
  reportReasonTextSelected: {
    color: '#667eea',
    fontWeight: '600',
  },
  selectedReasonContainer: {
    backgroundColor: '#1F1F24',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 30,
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 16,
    borderLeftWidth: 3,
    borderLeftColor: '#667eea',
  },
  selectedReasonLabel: {
    color: '#888',
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  selectedReasonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  reportDescriptionContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  reportDescriptionLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  reportDescriptionInput: {
    backgroundColor: '#1F1F24',
    borderRadius: 30,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 15,
    minHeight: 120,
    maxHeight: 200,
    borderWidth: 1,
    borderColor: '#333',
    textAlignVertical: 'top',
  },
  reportDescriptionCounter: {
    color: '#666',
    fontSize: 12,
    textAlign: 'right',
    marginTop: 6,
  },
  reportSubmitButton: {
    backgroundColor: '#667eea',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 20,
  },
  reportSubmitButtonDisabled: {
    backgroundColor: '#333',
    opacity: 0.5,
  },
  reportSubmitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
