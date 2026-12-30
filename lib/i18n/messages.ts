import { later } from '@/lib/i18n';

// Messages that do not come from our own pages but from the login (Supabase) and from the database functions.
// They arrive in English and are translated where they are shown: tr(error.message).
// This file is only a list for the dictionary (tools/i18n/check.mjs), nothing imports it.
later('Invalid login credentials');
later('Email not confirmed');
later('User already registered');
later('Password should be at least 6 characters.');
later('New password should be different from the old password.');
later('Email rate limit exceeded');
later('Unable to validate email address: invalid format');
later('Failed to fetch');
later('Not allowed');
later('No user with that name.');
later('You can only show achievements you have earned.');
later('Each achievement can only be shown once.');
later('Only school admins can remove people.');
later('Only school admins can add people.');
later('Only school admins can do that.');
later('Only the owner can hand over the school.');
later('The owner is always an admin.');
later('The owner cannot be removed. Hand the school over to someone else first.');
later('This school has reached 300 photos.');
later('Your logbook is full (5000 entries).');
later('Your gear list is full (60 items).');
later('This post was already handled.');
later('This post is no longer a guest post.');
later('This account already has its own review here. Delete one of the two first.');
later('That is a lot of fish for one spot (40 per person).');
later('Slow down a little, you are sending too fast.');
later('Please log in and confirm your email first.');
later('You cannot remove your own admin role.');
