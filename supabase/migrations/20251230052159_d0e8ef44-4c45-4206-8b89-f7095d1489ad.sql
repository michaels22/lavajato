-- Create table for access renewal history
CREATE TABLE public.access_renewals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  renewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  days_added INTEGER NOT NULL,
  previous_expires_at TIMESTAMP WITH TIME ZONE,
  new_expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  renewal_type TEXT NOT NULL DEFAULT 'manual', -- 'manual', 'code', 'admin'
  activation_code TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.access_renewals ENABLE ROW LEVEL SECURITY;

-- Admins can view all renewal history
CREATE POLICY "Admins can view all renewals"
ON public.access_renewals
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Users can view their own renewal history
CREATE POLICY "Users can view their own renewals"
ON public.access_renewals
FOR SELECT
USING (auth.uid() = user_id);

-- Admins can insert renewals
CREATE POLICY "Admins can insert renewals"
ON public.access_renewals
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Users can insert their own renewals (for self-renewal with codes)
CREATE POLICY "Users can insert their own renewals"
ON public.access_renewals
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX idx_access_renewals_user_id ON public.access_renewals(user_id);
CREATE INDEX idx_access_renewals_created_at ON public.access_renewals(created_at DESC);