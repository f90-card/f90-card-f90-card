CREATE OR REPLACE FUNCTION public.f90_admin_order_status_override(p_actor uuid,p_id uuid,p_status text,p_note text DEFAULT '',p_external text DEFAULT NULL,p_cost numeric DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE o public.f90_orders%ROWTYPE; actor_role text; old_status text;
BEGIN
 actor_role:=public.f90_private.require_actor(p_actor,ARRAY['manager','admin']);
 IF p_status NOT IN ('queued','submitting','processing','completed','partial','review','failed','refunded') THEN RAISE EXCEPTION 'F90_STATUS'; END IF;
 IF p_cost IS NOT NULL AND (actor_role<>'manager' OR p_cost<0 OR p_cost>1000000000) THEN RAISE EXCEPTION 'F90_FORBIDDEN'; END IF;
 SELECT * INTO o FROM public.f90_orders WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'F90_NOT_FOUND'; END IF;
 old_status:=o.status;
 UPDATE public.f90_orders SET status=p_status,provider_order_id=coalesce(nullif(p_external,''),provider_order_id),cost_usd=coalesce(p_cost,cost_usd),
 started_at=CASE WHEN p_status IN ('submitting','processing','completed','partial') THEN coalesce(started_at,now()) ELSE started_at END,
 completed_at=CASE WHEN p_status IN ('completed','partial','failed','refunded') THEN coalesce(completed_at,now()) ELSE NULL END,
 next_sync_at=CASE WHEN p_status IN ('queued','processing') AND fulfillment='automatic' THEN now()+interval '1 minute' ELSE next_sync_at END,
 updated_at=now() WHERE id=p_id RETURNING * INTO o;
 INSERT INTO public.f90_order_events(order_id,status,note) VALUES(o.id,p_status,left('تعديل يدوي من الإدارة دون تغيير رصيد العميل أو إعادة الإرسال: '||coalesce(p_note,''),2000));
 INSERT INTO public.f90_audit(actor_id,action,target_id,details) VALUES(p_actor,'order.status_override',o.id::text,jsonb_build_object('from_status',old_status,'to_status',p_status,'wallet_changed',false,'provider_order_id',o.provider_order_id));
 RETURN to_jsonb(o);
END; $$;
