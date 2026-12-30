import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();

    const name = formData.get('name') as string | null;
    const expiryDate = formData.get('expiryDate') as string | null;
    const priceRaw = formData.get('price') as string | null;
    const image = formData.get('image') as File | null;

    if (!name || !expiryDate || !priceRaw) {
      return NextResponse.json(
        { error: 'الاسم وتاريخ الانتهاء والسعر حقول مطلوبة' },
        { status: 400 }
      );
    }

    const price = parseFloat(priceRaw);
    if (Number.isNaN(price) || price &lt; 0) {
      return NextResponse.json(
        { error: 'السعر غير صالح' },
        { status: 400 }
      );
    }

    let imageUrl: string | null = null;

    if (image &amp;&amp; image.size &gt; 0) {
      const fileExt = image.name.split('.').pop();
      const fileName = `${Date.now()}-${crypto.randomUUID()}.${fileExt}`;
      const buffer = Buffer.from(await image.arrayBuffer());

      const { error: uploadError } = await supabase.storage
        .from('products')
        .upload(fileName, buffer, {
          contentType: image.type || 'image/jpeg',
          upsert: false,
        });

      if (uploadError) {
        return NextResponse.json(
          { error: 'فشل رفع الصورة', details: uploadError.message },
          { status: 500 }
        );
      }

      const { data: publicUrlData } = supabase.storage
        .from('products')
        .getPublicUrl(fileName);

      imageUrl = publicUrlData.publicUrl;
    }

    const { data, error: dbError } = await supabase
      .from('products')
      .insert([
        {
          name: name.trim(),
          expiry_date: expiryDate,
          price,
          image_url: imageUrl,
        },
      ])
      .select()
      .single();

    if (dbError) {
      return NextResponse.json(
        { error: 'فشل حفظ المنتج في قاعدة البيانات', details: dbError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ product: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: 'حدث خطأ غير متوقع', details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
