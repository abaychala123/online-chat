

-- 1. USER PROFILES
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id)
        ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. MESSAGES
CREATE TABLE public.messages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sender_id UUID NOT NULL REFERENCES public.profiles(id)
        ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.profiles(id)
        ON DELETE CASCADE,
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'sent'
        CHECK (status IN ('sent', 'delivered', 'read')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CHECK (sender_id <> receiver_id),
    CHECK (char_length(content) BETWEEN 1 AND 5000)
);

CREATE INDEX messages_conversation_idx
ON public.messages(sender_id, receiver_id, created_at);

-- 3. AUTOMATIC PROFILE CREATION
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, username)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
        LOWER(COALESCE(NEW.raw_user_meta_data ->> 'username', ''))
    );
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- 4. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- 5. PROFILE POLICIES
CREATE POLICY "Authenticated users can search profiles"
ON public.profiles
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Users can update their own profile"
ON public.profiles
FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- 6. MESSAGE POLICIES
CREATE POLICY "Participants can view messages"
ON public.messages
FOR SELECT TO authenticated
USING (
    auth.uid() = sender_id
    OR auth.uid() = receiver_id
);

CREATE POLICY "Users can send messages"
ON public.messages
FOR INSERT TO authenticated
WITH CHECK (
    auth.uid() = sender_id
    AND sender_id <> receiver_id
);

CREATE POLICY "Receivers can update message status"
ON public.messages
FOR UPDATE TO authenticated
USING (auth.uid() = receiver_id)
WITH CHECK (auth.uid() = receiver_id);

CREATE POLICY "Senders can delete their own messages"
ON public.messages
FOR DELETE TO authenticated
USING (auth.uid() = sender_id);

-- 7. ADD MESSAGES TO REALTIME
ALTER PUBLICATION supabase_realtime
ADD TABLE public.messages;
