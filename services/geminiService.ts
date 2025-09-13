/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { GoogleGenAI, GenerateContentResponse, Modality } from "@google/genai";

const fileToPart = async (file: File) => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
    const { mimeType, data } = dataUrlToParts(dataUrl);
    return { inlineData: { mimeType, data } };
};

const dataUrlToParts = (dataUrl: string) => {
    const arr = dataUrl.split(',');
    if (arr.length < 2) throw new Error("Invalid data URL");
    const mimeMatch = arr[0].match(/:(.*?);/);
    if (!mimeMatch || !mimeMatch[1]) throw new Error("Could not parse MIME type from data URL");
    return { mimeType: mimeMatch[1], data: arr[1] };
}

const dataUrlToPart = (dataUrl: string) => {
    const { mimeType, data } = dataUrlToParts(dataUrl);
    return { inlineData: { mimeType, data } };
}

const handleApiResponse = (response: GenerateContentResponse): string => {
    if (response.promptFeedback?.blockReason) {
        const { blockReason, blockReasonMessage } = response.promptFeedback;
        const errorMessage = `Permintaan diblokir. Alasan: ${blockReason}. ${blockReasonMessage || ''}`;
        throw new Error(errorMessage);
    }

    // Find the first image part in any candidate
    for (const candidate of response.candidates ?? []) {
        const imagePart = candidate.content?.parts?.find(part => part.inlineData);
        if (imagePart?.inlineData) {
            const { mimeType, data } = imagePart.inlineData;
            return `data:${mimeType};base64,${data}`;
        }
    }

    const finishReason = response.candidates?.[0]?.finishReason;
    if (finishReason && finishReason !== 'STOP') {
        const errorMessage = `Pembuatan gambar berhenti tiba-tiba. Alasan: ${finishReason}. Ini sering terkait dengan pengaturan keamanan.`;
        throw new Error(errorMessage);
    }
    const textFeedback = response.text?.trim();
    const errorMessage = `Model AI tidak mengembalikan gambar. ` + (textFeedback ? `Model merespons dengan teks: "${textFeedback}"` : "Ini bisa terjadi karena filter keamanan atau jika permintaan terlalu rumit. Silakan coba gambar lain.");
    throw new Error(errorMessage);
};

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
const model = 'gemini-2.5-flash-image-preview';

export const generateModelImage = async (userImage: File): Promise<string> => {
    const userImagePart = await fileToPart(userImage);
    const prompt = "Anda adalah AI fotografer mode ahli. Ubah orang dalam gambar ini menjadi foto model fashion seluruh badan yang cocok untuk situs web e-commerce. Latar belakang harus bersih, studio netral (abu-abu terang, #f0f0f0). Orang tersebut harus memiliki ekspresi model yang netral dan profesional. Pertahankan identitas, fitur unik, dan tipe tubuh orang tersebut, tetapi tempatkan mereka dalam pose model berdiri standar yang santai. Gambar akhir harus fotorealistis. Kembalikan HANYA gambar akhir.";
    const response = await ai.models.generateContent({
        model,
        contents: { parts: [userImagePart, { text: prompt }] },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });
    return handleApiResponse(response);
};

export const generateVirtualTryOnImage = async (modelImageUrl: string, garmentImage: File): Promise<string> => {
    const modelImagePart = dataUrlToPart(modelImageUrl);
    const garmentImagePart = await fileToPart(garmentImage);
    const prompt = `Anda adalah AI uji coba virtual ahli. Anda akan diberi 'gambar model' dan 'gambar pakaian'. Tugas Anda adalah membuat gambar fotorealistis baru di mana orang dari 'gambar model' mengenakan pakaian dari 'gambar pakaian'.

**Aturan Penting:**
1.  **Penggantian Pakaian Lengkap:** Anda HARUS sepenuhnya MENGHAPUS dan MENGGANTI item pakaian yang dikenakan oleh orang di 'gambar model' dengan pakaian baru. Tidak ada bagian dari pakaian asli (misalnya, kerah, lengan, pola) yang boleh terlihat di gambar akhir.
2.  **Pertahankan Model:** Wajah, rambut, bentuk tubuh, dan pose orang dari 'gambar model' HARUS tetap tidak berubah.
3.  **Pertahankan Latar Belakang:** Seluruh latar belakang dari 'gambar model' HARUS dipertahankan dengan sempurna.
4.  **Terapkan Pakaian:** Paskan pakaian baru secara realistis pada orang tersebut. Pakaian harus beradaptasi dengan pose mereka dengan lipatan, bayangan, dan pencahayaan alami yang konsisten dengan pemandangan asli.
5.  **Keluaran:** Kembalikan HANYA gambar akhir yang telah diedit. Jangan sertakan teks apa pun.`;
    const response = await ai.models.generateContent({
        model,
        contents: { parts: [modelImagePart, garmentImagePart, { text: prompt }] },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });
    return handleApiResponse(response);
};

export const generatePoseVariation = async (tryOnImageUrl: string, poseInstruction: string): Promise<string> => {
    const tryOnImagePart = dataUrlToPart(tryOnImageUrl);
    const prompt = `Anda adalah AI fotografer mode ahli. Ambil gambar ini dan hasilkan kembali dari perspektif yang berbeda. Orang, pakaian, dan gaya latar belakang harus tetap identik. Perspektif baru harus: "${poseInstruction}". Kembalikan HANYA gambar akhir.`;
    const response = await ai.models.generateContent({
        model,
        contents: { parts: [tryOnImagePart, { text: prompt }] },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });
    return handleApiResponse(response);
};

export const generateEmotionVariation = async (tryOnImageUrl: string, emotionInstruction: string): Promise<string> => {
    const tryOnImagePart = dataUrlToPart(tryOnImageUrl);
    const prompt = `Anda adalah AI editor foto ahli. Ambil gambar ini dan hasilkan kembali, HANYA ubah ekspresi wajah orang tersebut menjadi '${emotionInstruction}'. Orang, pakaian, pose, dan latar belakang harus tetap identik. Gambar akhir harus fotorealistis. Kembalikan HANYA gambar akhir.`;
    const response = await ai.models.generateContent({
        model,
        contents: { parts: [tryOnImagePart, { text: prompt }] },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });
    return handleApiResponse(response);
};

export const generateBackgroundVariation = async (tryOnImageUrl: string, backgroundInstruction: string): Promise<string> => {
    const tryOnImagePart = dataUrlToPart(tryOnImageUrl);
    const prompt = `Anda adalah AI editor foto ahli. Ambil gambar ini dan ganti latar belakangnya dengan mulus dengan yang baru yang dideskripsikan sebagai: '${backgroundInstruction}'.

**Aturan Penting:**
1.  **Pertahankan Subjek:** Orang, pakaian, pose, dan ekspresi wajahnya HARUS tetap sama sekali tidak berubah dan dipertahankan dengan sempurna. Subjek harus diisolasi dengan sempurna dari latar belakang asli.
2.  **Integrasi Realistis:** Pencahayaan, bayangan, dan pantulan pada orang tersebut harus disesuaikan secara realistis agar sesuai dengan lingkungan latar belakang baru.
3.  **Kualitas Tinggi:** Gambar akhir harus fotorealistis dan beresolusi tinggi.
4.  **Keluaran:** Kembalikan HANYA gambar akhir yang telah diedit. Jangan sertakan teks apa pun.`;
    const response = await ai.models.generateContent({
        model,
        contents: { parts: [tryOnImagePart, { text: prompt }] },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });
    return handleApiResponse(response);
};

export const generateUploadedBackgroundVariation = async (tryOnImageUrl: string, backgroundImage: File): Promise<string> => {
    const tryOnImagePart = dataUrlToPart(tryOnImageUrl);
    const backgroundImagePart = await fileToPart(backgroundImage);
    const prompt = `Anda adalah AI editor foto ahli. Anda akan diberi dua gambar: 'gambar subjek' dan 'gambar latar belakang'. Tugas Anda adalah menempatkan orang dari 'gambar subjek' ke dalam 'gambar latar belakang' dengan mulus.

**Aturan Penting:**
1.  **Pertahankan Subjek:** Orang dari 'gambar subjek', beserta pakaian, pose, dan ekspresi wajahnya, HARUS tetap sama sekali tidak berubah dan dipertahankan dengan sempurna.
2.  **Gunakan Latar Belakang Baru:** 'Gambar latar belakang' yang disediakan harus digunakan sebagai latar belakang baru.
3.  **Integrasi Realistis:** Pencahayaan, bayangan, dan pantulan pada orang tersebut harus disesuaikan secara realistis agar sesuai dengan lingkungan latar belakang baru.
4.  **Kualitas Tinggi:** Gambar akhir harus fotorealistis dan beresolusi tinggi.
5.  **Keluaran:** Kembalikan HANYA gambar akhir yang telah diedit. Jangan sertakan teks apa pun.`;
    const response = await ai.models.generateContent({
        model,
        contents: { parts: [tryOnImagePart, backgroundImagePart, { text: prompt }] },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });
    return handleApiResponse(response);
}

export const generateColorVariation = async (tryOnImageUrl: string, colorInstruction: string): Promise<string> => {
    if (colorInstruction === 'Asli') {
        return tryOnImageUrl;
    }
    const tryOnImagePart = dataUrlToPart(tryOnImageUrl);
    const prompt = `Anda adalah AI editor foto ahli yang berspesialisasi dalam pakaian. Ambil gambar ini dan ubah warna pakaian utama yang dikenakan orang tersebut menjadi '${colorInstruction}'.

**Aturan Penting:**
1.  **Pertahankan Detail:** Tekstur, properti bahan, ukuran, dan logo atau grafis yang ada pada pakaian HARUS dipertahankan dengan sempurna.
2.  **Pertahankan Subjek & Pemandangan:** Orang (termasuk warna kulit, rambut), pose, ekspresi wajah, dan seluruh latar belakang harus tetap sama sekali tidak berubah.
3.  **Pencahayaan Realistis:** Pencahayaan, bayangan, dan sorotan pada pakaian harus disesuaikan secara realistis agar sesuai dengan warna baru dalam kondisi pencahayaan pemandangan yang ada.
4.  **Perubahan Tertarget:** Hanya ubah warna item pakaian utama. Jika ada beberapa lapisan, targetkan yang paling menonjol.
5.  **Keluaran:** Kembalikan HANYA gambar fotorealistis akhir yang telah diedit. Jangan sertakan teks apa pun.`;
    const response = await ai.models.generateContent({
        model,
        contents: { parts: [tryOnImagePart, { text: prompt }] },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });
    return handleApiResponse(response);
};