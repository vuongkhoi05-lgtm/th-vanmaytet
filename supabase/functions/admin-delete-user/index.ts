
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
    if (req.method === "OPTIONS") {
        return new Response("ok", {
            headers: corsHeaders,
        });
    }

    const respond = (status: number, data: object) => {
        return new Response(JSON.stringify(data), {
            status,
            headers: {
                ...corsHeaders,
                "Content-Type": "application/json",
            },
        });
    };

    try {
        if (req.method !== "POST") {
            return respond(405, {
                error: "Method not allowed",
            });
        }

        const authHeader = req.headers.get("Authorization");

        if (!authHeader?.startsWith("Bearer ")) {
            return respond(401, {
                error: "Bạn chưa đăng nhập.",
            });
        }

        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
        const serviceRoleKey =
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

        // Xác minh người đang đăng nhập
        const userClient = createClient(
            supabaseUrl,
            anonKey,
            {
                global: {
                    headers: {
                        Authorization: authHeader,
                    },
                },
                auth: {
                    persistSession: false,
                },
            }
        );

        const {
            data: { user: adminUser },
            error: authError,
        } = await userClient.auth.getUser();

        if (authError || !adminUser) {
            return respond(401, {
                error: "Phiên đăng nhập không hợp lệ.",
            });
        }

        // Client quyền quản trị chỉ chạy trên máy chủ
        const adminClient = createClient(
            supabaseUrl,
            serviceRoleKey,
            {
                auth: {
                    persistSession: false,
                },
            }
        );

        // Kiểm tra vai trò Admin trong profiles
        const { data: adminProfile, error: adminError } =
            await adminClient
                .from("profiles")
                .select("role")
                .eq("id", adminUser.id)
                .single();

        if (
            adminError ||
            adminProfile?.role !== "admin"
        ) {
            return respond(403, {
                error: "Bạn không có quyền Admin.",
            });
        }

        const { userId } = await req.json();

        // Kiểm tra ID tài khoản cần xóa
        if (
            typeof userId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
        ) {
            return respond(400, {
                error: "ID tài khoản không hợp lệ.",
            });
        }

        // Không cho tự xóa tài khoản
        if (userId === adminUser.id) {
            return respond(400, {
                error: "Không thể xóa tài khoản của chính mình.",
            });
        }

        // Kiểm tra tài khoản mục tiêu
        const { data: targetProfile, error: targetError } =
            await adminClient
                .from("profiles")
                .select("id, role, email")
                .eq("id", userId)
                .single();

        if (targetError || !targetProfile) {
            return respond(404, {
                error: "Không tìm thấy tài khoản.",
            });
        }

        // Không cho xóa Admin khác
        if (targetProfile.role === "admin") {
            return respond(403, {
                error: "Không được phép xóa tài khoản Admin.",
            });
        }

        // Xóa tài khoản khỏi Supabase Auth
        const { error: deleteError } =
            await adminClient.auth.admin.deleteUser(userId);

        if (deleteError) {
            return respond(500, {
                error: deleteError.message,
            });
        }

        return respond(200, {
            success: true,
            message: "Đã xóa tài khoản người chơi.",
            email: targetProfile.email,
        });

    } catch (error) {
        return respond(500, {
            error: error instanceof Error
                ? error.message
                : "Lỗi máy chủ.",
        });
    }
});
