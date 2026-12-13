// ============================================
// Admin Categories API
// ============================================
import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/auth";
import { getAdminCategories } from "@/lib/db/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const categories = await getAdminCategories();

  return NextResponse.json({
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      productCount: c._count.products,
      isActive: c.isActive,
      sortOrder: c.sortOrder,
      isCombo: c.isCombo,
      image: c.image,
    })),
  });
}

// POST — Create category
export async function POST(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { name, slug, description, isCombo, image } = await request.json();

  if (!name || !slug) {
    return NextResponse.json({ error: "Name and slug are required" }, { status: 400 });
  }

  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing) {
    return NextResponse.json(
      { error: `A category with the slug "${slug}" already exists. Choose a different name or slug.` },
      { status: 409 }
    );
  }

  const category = await prisma.category.create({
    data: {
      name,
      slug,
      description: description || null,
      isCombo: Boolean(isCombo),
      image: image?.trim() || null,
    },
  });

  return NextResponse.json({ category }, { status: 201 });
}

// PUT — Update an existing category
export async function PUT(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, name, slug, description, isCombo, isActive, sortOrder, image } =
    await request.json();

  if (!id) {
    return NextResponse.json({ error: "Category id is required" }, { status: 400 });
  }

  // A slug change must not collide with another category.
  if (slug) {
    const clash = await prisma.category.findUnique({ where: { slug } });
    if (clash && clash.id !== id) {
      return NextResponse.json(
        { error: `Another category already uses the slug "${slug}".` },
        { status: 409 }
      );
    }
  }

  const category = await prisma.category.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(slug !== undefined ? { slug } : {}),
      ...(description !== undefined ? { description: description || null } : {}),
      ...(isCombo !== undefined ? { isCombo: Boolean(isCombo) } : {}),
      // Empty string clears the image rather than storing ""
      ...(image !== undefined ? { image: image?.trim() || null } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      ...(sortOrder !== undefined ? { sortOrder: Number(sortOrder) } : {}),
    },
  });

  return NextResponse.json({ category });
}

// DELETE — Remove a category (refuses if products still reference it)
export async function DELETE(request: NextRequest) {
  const supabaseUser = await getUser();
  if (!supabaseUser || !(await isAdmin(supabaseUser.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Category id is required" }, { status: 400 });
  }

  // Tell the admin what to do, not just that it failed.
  const productCount = await prisma.product.count({ where: { categoryId: id } });
  if (productCount > 0) {
    return NextResponse.json(
      {
        error: `This category still has ${productCount} product${
          productCount === 1 ? "" : "s"
        }. Move them to another category first, then delete it.`,
      },
      { status: 409 }
    );
  }

  await prisma.category.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
