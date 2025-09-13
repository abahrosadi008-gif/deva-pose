/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloudIcon, CameraIcon } from './icons';
import { Compare } from './ui/compare';
import { generateModelImage } from '../services/geminiService';
import Spinner from './Spinner';
import { getFriendlyErrorMessage } from '../lib/utils';

interface StartScreenProps {
  onModelFinalized: (modelUrl: string) => void;
}

const CameraView: React.FC<{
  onCapture: (file: File) => void;
  onClose: () => void;
}> = ({ onCapture, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: "user" },
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
        setError("Tidak dapat mengakses kamera. Pastikan Anda telah memberikan izin.");
      }
    };
    startCamera();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const handleCapture = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const context = canvas.getContext('2d');
    if (context) {
      context.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], `capture-${Date.now()}.png`, { type: 'image/png' });
          onCapture(file);
        }
      }, 'image/png');
    }
  };

  return (
    <motion.div 
      className="fixed inset-0 bg-black/80 z-50 flex flex-col items-center justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="relative w-full max-w-lg aspect-[3/4] bg-gray-900 rounded-lg overflow-hidden">
        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
        {error && <div className="absolute inset-0 flex items-center justify-center text-white p-4 text-center">{error}</div>}
      </div>
      <div className="flex items-center gap-4 mt-6">
        <button onClick={onClose} className="px-6 py-2 text-white bg-gray-700 rounded-md hover:bg-gray-600">Batal</button>
        <button 
          onClick={handleCapture} 
          className="w-20 h-20 rounded-full bg-white flex items-center justify-center border-4 border-gray-400"
          aria-label="Ambil foto"
          disabled={!!error}
        >
          <div className="w-16 h-16 rounded-full bg-white active:bg-gray-200"></div>
        </button>
        <div className="w-[88px]"></div>
      </div>
    </motion.div>
  );
};


const StartScreen: React.FC<StartScreenProps> = ({ onModelFinalized }) => {
  const [userImageUrl, setUserImageUrl] = useState<string | null>(null);
  const [generatedModelUrl, setGeneratedModelUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  const handleFileSelect = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
        setError('Silakan pilih file gambar.');
        return;
    }
    setIsCameraOpen(false);

    const reader = new FileReader();
    reader.onload = async (e) => {
        const dataUrl = e.target?.result as string;
        setUserImageUrl(dataUrl);
        setIsGenerating(true);
        setGeneratedModelUrl(null);
        setError(null);
        try {
            const result = await generateModelImage(file);
            setGeneratedModelUrl(result);
        } catch (err) {
            setError(getFriendlyErrorMessage(err, 'Gagal membuat model'));
            setUserImageUrl(null);
        } finally {
            setIsGenerating(false);
        }
    };
    reader.readAsDataURL(file);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  const reset = () => {
    setUserImageUrl(null);
    setGeneratedModelUrl(null);
    setIsGenerating(false);
    setError(null);
  };

  const screenVariants = {
    initial: { opacity: 0, x: -20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 20 },
  };

  return (
    <>
      <AnimatePresence>
        {isCameraOpen && <CameraView onCapture={handleFileSelect} onClose={() => setIsCameraOpen(false)} />}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {!userImageUrl ? (
          <motion.div
            key="uploader"
            className="w-full max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-12"
            variants={screenVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.4, ease: "easeInOut" }}
          >
            <div className="lg:w-1/2 flex flex-col items-center lg:items-start text-center lg:text-left">
              <div className="max-w-lg">
                <h1 className="text-5xl md:text-6xl font-serif font-bold text-gray-900 leading-tight">
                  Ciptakan Model Anda untuk Tampilan Apa Pun.
                </h1>
                <p className="mt-4 text-lg text-gray-600">
                  Pernah bertanya-tanya bagaimana sebuah pakaian akan terlihat pada Anda? Berhentilah menebak. Unggah foto dan lihat sendiri. AI kami akan menciptakan model pribadi Anda, siap untuk mencoba apa saja.
                </p>
                <hr className="my-8 border-gray-200" />
                <div className="flex flex-col items-center lg:items-start w-full gap-3">
                  <div className="w-full flex flex-col sm:flex-row gap-3">
                    <label htmlFor="image-upload-start" className="w-full sm:w-1/2 relative flex items-center justify-center px-8 py-3 text-base font-semibold text-white bg-gray-900 rounded-md cursor-pointer group hover:bg-gray-700 transition-colors">
                      <UploadCloudIcon className="w-5 h-5 mr-3" />
                      Unggah Foto
                    </label>
                    <input id="image-upload-start" type="file" className="hidden" accept="image/png, image/jpeg, image/webp, image/avif, image/heic, image/heif" onChange={handleFileChange} />
                    <button onClick={() => setIsCameraOpen(true)} className="w-full sm:w-1/2 relative flex items-center justify-center px-8 py-3 text-base font-semibold text-gray-800 bg-gray-200 rounded-md cursor-pointer group hover:bg-gray-300 transition-colors">
                      <CameraIcon className="w-5 h-5 mr-3" />
                      Ambil Foto
                    </button>
                  </div>
                  <p className="text-gray-500 text-sm">Pilih foto seluruh badan yang jelas. Foto wajah saja juga bisa, tetapi foto seluruh badan lebih disarankan untuk hasil terbaik.</p>
                  <p className="text-gray-500 text-xs mt-1">Dengan mengunggah, Anda setuju untuk tidak membuat konten yang berbahaya, eksplisit, atau melanggar hukum. Layanan ini hanya untuk penggunaan kreatif dan bertanggung jawab.</p>
                  {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
                </div>
              </div>
            </div>
            <div className="w-full lg:w-1/2 flex flex-col items-center justify-center">
              <Compare
                firstImage="https://storage.googleapis.com/gemini-95-icons/asr-tryon.jpg"
                secondImage="https://storage.googleapis.com/gemini-95-icons/asr-tryon-model.png"
                slideMode="drag"
                className="w-full max-w-sm aspect-[2/3] rounded-2xl bg-gray-200"
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="compare"
            className="w-full max-w-6xl mx-auto h-full flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12"
            variants={screenVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.4, ease: "easeInOut" }}
          >
            <div className="md:w-1/2 flex-shrink-0 flex flex-col items-center md:items-start">
              <div className="text-center md:text-left">
                <h1 className="text-4xl md:text-5xl font-serif font-bold text-gray-900 leading-tight">
                  The New You
                </h1>
                <p className="mt-2 text-md text-gray-600">
                  Geser slider untuk melihat transformasi Anda.
                </p>
              </div>
              
              {isGenerating && (
                <div className="flex items-center gap-3 text-lg text-gray-700 font-serif mt-6">
                  <Spinner />
                  <span>Membuat model Anda...</span>
                </div>
              )}

              {error && 
                <div className="text-center md:text-left text-red-600 max-w-md mt-6">
                  <p className="font-semibold">Pembuatan Gagal</p>
                  <p className="text-sm mb-4">{error}</p>
                  <button onClick={reset} className="text-sm font-semibold text-gray-700 hover:underline">Coba Lagi</button>
                </div>
              }
              
              <AnimatePresence>
                {generatedModelUrl && !isGenerating && !error && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.5 }}
                    className="flex flex-col sm:flex-row items-center gap-4 mt-8"
                  >
                    <button 
                      onClick={reset}
                      className="w-full sm:w-auto px-6 py-3 text-base font-semibold text-gray-700 bg-gray-200 rounded-md cursor-pointer hover:bg-gray-300 transition-colors"
                    >
                      Gunakan Foto Lain
                    </button>
                    <button 
                      onClick={() => onModelFinalized(generatedModelUrl)}
                      className="w-full sm:w-auto relative inline-flex items-center justify-center px-8 py-3 text-base font-semibold text-white bg-gray-900 rounded-md cursor-pointer group hover:bg-gray-700 transition-colors"
                    >
                      Lanjutkan ke Penataan &rarr;
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="md:w-1/2 w-full flex items-center justify-center">
              <div 
                className={`relative rounded-[1.25rem] transition-all duration-700 ease-in-out ${isGenerating ? 'border border-gray-300 animate-pulse' : 'border border-transparent'}`}
              >
                <Compare
                  firstImage={userImageUrl}
                  secondImage={generatedModelUrl ?? userImageUrl}
                  slideMode="drag"
                  className="w-[280px] h-[420px] sm:w-[320px] sm:h-[480px] lg:w-[400px] lg:h-[600px] rounded-2xl bg-gray-200"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default StartScreen;