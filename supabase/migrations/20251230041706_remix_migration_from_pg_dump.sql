CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "plpgsql" WITH SCHEMA "pg_catalog";
CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";
BEGIN;

--
-- PostgreSQL database dump
--


-- Dumped from database version 17.6
-- Dumped by pg_dump version 18.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'admin',
    'user'
);


--
-- Name: user_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_status AS ENUM (
    'pending',
    'active',
    'suspended',
    'expired'
);


--
-- Name: consume_activation_code(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consume_activation_code(code_input text, user_id_input uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  code_record activation_codes%ROWTYPE;
  new_uses INTEGER;
BEGIN
  SELECT * INTO code_record
  FROM activation_codes
  WHERE code = UPPER(code_input)
    AND current_uses < max_uses
    AND (expires_at IS NULL OR expires_at > NOW())
  FOR UPDATE;
  
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  
  new_uses := code_record.current_uses + 1;
  
  UPDATE activation_codes
  SET 
    current_uses = new_uses,
    is_used = (new_uses >= max_uses),
    used_by = CASE WHEN new_uses >= max_uses THEN user_id_input ELSE used_by END
  WHERE id = code_record.id;
  
  RETURN true;
END;
$$;


--
-- Name: get_user_email_by_username(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_user_email_by_username(username_input text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  user_email text;
  user_id_found uuid;
BEGIN
  -- Get user_id from profiles
  SELECT id INTO user_id_found
  FROM profiles
  WHERE username = username_input;
  
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  
  -- Get email from auth.users
  SELECT email INTO user_email
  FROM auth.users
  WHERE id = user_id_found;
  
  RETURN user_email;
END;
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: validate_activation_code(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_activation_code(code_input text) RETURNS TABLE(is_valid boolean, access_duration_days integer)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  code_record activation_codes%ROWTYPE;
BEGIN
  SELECT * INTO code_record
  FROM activation_codes
  WHERE code = UPPER(code_input)
    AND current_uses < max_uses
    AND (expires_at IS NULL OR expires_at > NOW());
  
  IF FOUND THEN
    RETURN QUERY SELECT true, code_record.access_duration_days;
  ELSE
    RETURN QUERY SELECT false, 0;
  END IF;
END;
$$;


SET default_table_access_method = heap;

--
-- Name: activation_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activation_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    is_used boolean DEFAULT false NOT NULL,
    used_by uuid,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    max_uses integer DEFAULT 1 NOT NULL,
    current_uses integer DEFAULT 0 NOT NULL,
    access_duration_days integer DEFAULT 30 NOT NULL,
    CONSTRAINT code_format CHECK ((code ~ '^[A-Z0-9]{4,20}$'::text)),
    CONSTRAINT duration_reasonable CHECK (((access_duration_days >= 1) AND (access_duration_days <= 3650))),
    CONSTRAINT max_uses_reasonable CHECK (((max_uses >= 1) AND (max_uses <= 1000)))
);


--
-- Name: employees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employees (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    commission_rate numeric(5,2) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT employees_commission_rate_check CHECK (((commission_rate >= (0)::numeric) AND (commission_rate <= (100)::numeric)))
);


--
-- Name: expenses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.expenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    type text NOT NULL,
    description text,
    amount numeric(10,2) DEFAULT 0 NOT NULL,
    date date DEFAULT CURRENT_DATE NOT NULL,
    is_recurring boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT expenses_amount_check CHECK ((amount >= (0)::numeric)),
    CONSTRAINT expenses_type_check CHECK ((type = ANY (ARRAY['rent'::text, 'water'::text, 'energy'::text, 'other'::text])))
);


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    cost numeric(10,2) DEFAULT 0 NOT NULL,
    quantity numeric(10,2) DEFAULT 0 NOT NULL,
    unit text DEFAULT 'un'::text NOT NULL,
    is_fixed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT products_cost_check CHECK ((cost >= (0)::numeric)),
    CONSTRAINT products_quantity_check CHECK ((quantity >= (0)::numeric))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    username text NOT NULL,
    full_name text NOT NULL,
    status public.user_status DEFAULT 'pending'::public.user_status NOT NULL,
    activated_at timestamp with time zone,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    force_password_change boolean DEFAULT false NOT NULL,
    CONSTRAINT fullname_length CHECK (((length(full_name) >= 2) AND (length(full_name) <= 100))),
    CONSTRAINT username_format CHECK ((username ~ '^[a-zA-Z0-9_]{3,20}$'::text))
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role DEFAULT 'user'::public.app_role NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: wash_products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wash_products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    wash_id uuid NOT NULL,
    product_id uuid NOT NULL,
    quantity numeric(10,2) DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT wash_products_quantity_check CHECK ((quantity > (0)::numeric))
);


--
-- Name: washes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.washes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    employee_id uuid NOT NULL,
    vehicle_type text NOT NULL,
    license_plate text,
    service_type text NOT NULL,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    commission numeric(10,2) DEFAULT 0 NOT NULL,
    date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT washes_commission_check CHECK ((commission >= (0)::numeric)),
    CONSTRAINT washes_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT washes_vehicle_type_check CHECK ((vehicle_type = ANY (ARRAY['car'::text, 'motorcycle'::text, 'truck'::text, 'suv'::text, 'van'::text])))
);


--
-- Name: activation_codes activation_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activation_codes
    ADD CONSTRAINT activation_codes_code_key UNIQUE (code);


--
-- Name: activation_codes activation_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activation_codes
    ADD CONSTRAINT activation_codes_pkey PRIMARY KEY (id);


--
-- Name: employees employees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_pkey PRIMARY KEY (id);


--
-- Name: expenses expenses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_username_key UNIQUE (username);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: wash_products wash_products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wash_products
    ADD CONSTRAINT wash_products_pkey PRIMARY KEY (id);


--
-- Name: washes washes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.washes
    ADD CONSTRAINT washes_pkey PRIMARY KEY (id);


--
-- Name: idx_employees_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_user_id ON public.employees USING btree (user_id);


--
-- Name: idx_expenses_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_expenses_date ON public.expenses USING btree (date);


--
-- Name: idx_expenses_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_expenses_user_id ON public.expenses USING btree (user_id);


--
-- Name: idx_products_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_user_id ON public.products USING btree (user_id);


--
-- Name: idx_wash_products_wash_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wash_products_wash_id ON public.wash_products USING btree (wash_id);


--
-- Name: idx_washes_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_washes_date ON public.washes USING btree (date);


--
-- Name: idx_washes_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_washes_employee_id ON public.washes USING btree (employee_id);


--
-- Name: idx_washes_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_washes_user_id ON public.washes USING btree (user_id);


--
-- Name: employees update_employees_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: expenses update_expenses_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: products update_products_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: profiles update_profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: washes update_washes_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_washes_updated_at BEFORE UPDATE ON public.washes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: activation_codes activation_codes_used_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activation_codes
    ADD CONSTRAINT activation_codes_used_by_fkey FOREIGN KEY (used_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: employees employees_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: expenses expenses_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: products products_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: wash_products wash_products_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wash_products
    ADD CONSTRAINT wash_products_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;


--
-- Name: wash_products wash_products_wash_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wash_products
    ADD CONSTRAINT wash_products_wash_id_fkey FOREIGN KEY (wash_id) REFERENCES public.washes(id) ON DELETE CASCADE;


--
-- Name: washes washes_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.washes
    ADD CONSTRAINT washes_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE RESTRICT;


--
-- Name: washes washes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.washes
    ADD CONSTRAINT washes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: profiles Admins can delete profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can delete profiles" ON public.profiles FOR DELETE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: activation_codes Admins can manage activation codes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage activation codes" ON public.activation_codes USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_roles Admins can manage all roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage all roles" ON public.user_roles USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: profiles Admins can update all profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update all profiles" ON public.profiles FOR UPDATE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: profiles Admins can view all profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: profiles Allow insert during signup; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow insert during signup" ON public.profiles FOR INSERT WITH CHECK ((auth.uid() = id));


--
-- Name: employees Users can create their own employees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own employees" ON public.employees FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: expenses Users can create their own expenses; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own expenses" ON public.expenses FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: products Users can create their own products; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own products" ON public.products FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: washes Users can create their own washes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own washes" ON public.washes FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: wash_products Users can create wash_products for their washes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create wash_products for their washes" ON public.wash_products FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.washes
  WHERE ((washes.id = wash_products.wash_id) AND (washes.user_id = auth.uid())))));


--
-- Name: employees Users can delete their own employees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own employees" ON public.employees FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: expenses Users can delete their own expenses; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own expenses" ON public.expenses FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: products Users can delete their own products; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own products" ON public.products FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: washes Users can delete their own washes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own washes" ON public.washes FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: wash_products Users can delete wash_products for their washes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete wash_products for their washes" ON public.wash_products FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.washes
  WHERE ((washes.id = wash_products.wash_id) AND (washes.user_id = auth.uid())))));


--
-- Name: employees Users can update their own employees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own employees" ON public.employees FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: expenses Users can update their own expenses; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own expenses" ON public.expenses FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: products Users can update their own products; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own products" ON public.products FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: profiles Users can update their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING ((auth.uid() = id));


--
-- Name: washes Users can update their own washes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own washes" ON public.washes FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: activation_codes Users can use activation codes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can use activation codes" ON public.activation_codes FOR UPDATE USING ((is_used = false)) WITH CHECK ((auth.uid() = used_by));


--
-- Name: employees Users can view their own employees; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own employees" ON public.employees FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: expenses Users can view their own expenses; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own expenses" ON public.expenses FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: products Users can view their own products; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own products" ON public.products FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: profiles Users can view their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING ((auth.uid() = id));


--
-- Name: user_roles Users can view their own roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own roles" ON public.user_roles FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: washes Users can view their own washes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own washes" ON public.washes FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: wash_products Users can view wash_products for their washes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view wash_products for their washes" ON public.wash_products FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.washes
  WHERE ((washes.id = wash_products.wash_id) AND (washes.user_id = auth.uid())))));


--
-- Name: activation_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.activation_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: employees; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

--
-- Name: expenses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

--
-- Name: products; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: wash_products; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wash_products ENABLE ROW LEVEL SECURITY;

--
-- Name: washes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.washes ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--




COMMIT;