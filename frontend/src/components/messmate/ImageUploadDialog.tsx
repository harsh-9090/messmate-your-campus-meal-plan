import { useState, useRef, useCallback, useEffect, useId, type RefObject } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Camera, Upload, Check, RefreshCcw } from "lucide-react";
import Webcam from "react-webcam";
import imageCompression from "browser-image-compression";
import { toast } from "sonner";

interface ImageUploadDialogProps {
  onClose: () => void;
  onUploadSuccess: (url: string) => void;
  title?: string;
  registration?: boolean;
  returnFocusRef?: RefObject<HTMLElement | null>;
}

export function ImageUploadDialog({
  onClose,
  onUploadSuccess,
  registration = false,
  returnFocusRef,
  title = "Update Profile Photo",
}: ImageUploadDialogProps) {
  const [activeTab, setActiveTab] = useState<"camera" | "upload">("camera");
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const feedbackId = useId();
  const [feedback, setFeedback] = useState("");
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const activeUpload = useRef<AbortController | null>(null);
  useEffect(() => () => activeUpload.current?.abort(), []);

  const closeDialog = () => {
    activeUpload.current?.abort();
    onClose();
  };

  const webcamRef = useRef<Webcam>(null);

  const handleCapture = useCallback(() => {
    if (webcamRef.current) {
      const imageSrc = webcamRef.current.getScreenshot();
      setCapturedImage(imageSrc);
    }
  }, [webcamRef]);

  const handleRetake = () => {
    setCapturedImage(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFeedback("");
      if (file.type && !file.type.startsWith("image/")) {
        setFeedback("Choose an image file.");
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => setFeedback("This image could not be read. Choose another photo.");
      reader.onload = () => {
        setCapturedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const dataURLtoFile = (dataurl: string, filename: string) => {
    const arr = dataurl.split(",");
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "";
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  };

  const handleSave = async () => {
    if (!capturedImage || isUploading) return;
    const controller = registration ? new AbortController() : null;
    activeUpload.current = controller;
    setFeedback("");

    try {
      setIsUploading(true);

      // Convert base64 to File
      const imageFile = dataURLtoFile(capturedImage, "profile.jpg");

      // Compress image
      const options = {
        maxSizeMB: 0.15, // Max 150kb
        maxWidthOrHeight: 800,
        useWebWorker: true,
        fileType: "image/jpeg",
      };

      const compressedFile = await imageCompression(imageFile, {
        ...options,
        signal: controller?.signal,
      });

      // Upload to Cloudinary
      const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
      const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

      if (!cloudName || !uploadPreset) {
        throw new Error("Cloudinary credentials are not configured in .env");
      }

      const formData = new FormData();
      formData.append("file", compressedFile);
      formData.append("upload_preset", uploadPreset);

      const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        body: formData,
        signal: controller?.signal,
      });

      if (!response.ok) {
        throw new Error("Failed to upload image to Cloudinary");
      }

      const data = await response.json();

      if (controller?.signal.aborted) return;
      if (typeof data?.secure_url !== "string" || !data.secure_url.trim()) {
        throw new Error("No photo was returned. Please try saving it again.");
      }
      if (!registration) toast.success("Image uploaded successfully!");
      onUploadSuccess(data.secure_url);
      onClose();
    } catch (error) {
      if (controller?.signal.aborted) return;
      const message = error instanceof Error ? error.message : "Failed to save image.";
      setFeedback(message);
    } finally {
      activeUpload.current = null;
      setIsUploading(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && (registration || !isUploading)) closeDialog();
      }}
    >
      <DialogContent
        className={registration ? "mk-auth-dialog" : "max-w-sm rounded-xl"}
        onCloseAutoFocus={(event) => {
          if (returnFocusRef?.current) {
            event.preventDefault();
            returnFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Take a clear photo showing the member's face, or upload one.
          </DialogDescription>
        </DialogHeader>

        <div className="py-2">
          {capturedImage ? (
            <div className="space-y-4">
              <div className="relative aspect-square overflow-hidden rounded-lg border bg-muted">
                <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
              </div>
              <div className="flex justify-center">
                <Button variant="outline" onClick={handleRetake} disabled={isUploading}>
                  <RefreshCcw className="mr-2 h-4 w-4" />
                  Retake Photo
                </Button>
              </div>
            </div>
          ) : (
            <Tabs
              value={activeTab}
              onValueChange={(v) => {
                if (v === "upload" || v === "camera") {
                  setActiveTab(v);
                  setFeedback("");
                  setCameraUnavailable(false);
                }
              }}
            >
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="camera">
                  <Camera className="h-4 w-4 mr-2" />
                  Camera
                </TabsTrigger>
                <TabsTrigger value="upload">
                  <Upload className="h-4 w-4 mr-2" />
                  Upload
                </TabsTrigger>
              </TabsList>

              <TabsContent value="camera" className="mt-0 space-y-4">
                <div className="overflow-hidden rounded-lg border bg-black flex justify-center items-center aspect-square">
                  <Webcam
                    audio={false}
                    ref={webcamRef}
                    onUserMediaError={() => setCameraUnavailable(true)}
                    onUserMedia={() => setCameraUnavailable(false)}
                    screenshotFormat="image/jpeg"
                    videoConstraints={{ facingMode: "user", aspectRatio: 1 }}
                    className="w-full h-full object-cover"
                  />
                </div>
                {cameraUnavailable && (
                  <p
                    className={registration ? "auth-note" : "text-sm text-muted-foreground"}
                    role="status"
                  >
                    Camera unavailable. Use Upload to choose a photo.
                  </p>
                )}
                <Button className="w-full" disabled={cameraUnavailable} onClick={handleCapture}>
                  <Camera className="mr-2 h-4 w-4" />
                  Capture Photo
                </Button>
              </TabsContent>

              <TabsContent value="upload" className="mt-0">
                <div className="flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-8 space-y-4 aspect-square">
                  <Upload className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm text-center text-muted-foreground">
                    Click below to select a photo from your device.
                  </p>
                  <Input
                    type="file"
                    aria-label="Choose a profile photo"
                    aria-describedby={feedback ? feedbackId : undefined}
                    aria-invalid={feedback ? true : undefined}
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="cursor-pointer"
                  />
                </div>
              </TabsContent>
            </Tabs>
          )}
        </div>

        {feedback && (
          <p
            id={feedbackId}
            className={registration ? "auth-error" : "text-sm text-destructive"}
            role="alert"
          >
            {feedback}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog} disabled={!registration && isUploading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!capturedImage || isUploading}>
            {isUploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <Check className="mr-2 h-4 w-4" />
                Save Photo
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
