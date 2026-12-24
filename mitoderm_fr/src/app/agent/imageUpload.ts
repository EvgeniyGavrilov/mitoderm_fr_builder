export type ImageSource={id:string;name:string;description:string;url?:string;mime?:string;size?:number;tokenEstimate?:import("./TokenUsage").SourceEstimate};
export type ImageRequest=(path:string,body?:unknown,signal?:AbortSignal)=>Promise<{source?:ImageSource;ok?:boolean}>;

export const maxImageBytes=50*1024*1024;
export const imageAccept="image/png,image/jpeg,image/webp,video/mp4,video/webm,.png,.jpg,.jpeg,.webp,.mp4,.webm";
const supportedMimes=new Set(["image/png","image/jpeg","image/webp","video/mp4","video/webm"]);

export function defaultImageName(file:File):string{
 const name=file.name.replace(/\.[^.]+$/,"").trim()||"Изображение";
 return Array.from(name).slice(0,100).join("");
}

export function validateImageFile(file:File){
 if(file.size>maxImageBytes)throw new Error("Файл больше 50 МБ");
 if(!supportedMimes.has(file.type.toLowerCase())&&!/\.(png|jpe?g|webp|mp4|webm)$/i.test(file.name))throw new Error("Поддерживаются PNG, JPEG, WebP, MP4 и WebM");
}

function encodeFile(file:File):Promise<string>{return new Promise((resolve,reject)=>{
 const reader=new FileReader();reader.onerror=()=>reject(new Error("Не удалось прочитать файл"));reader.onabort=()=>reject(new Error("Чтение файла отменено"));
 reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.readAsDataURL(file);
});}

export async function saveImageFile(file:File,request:ImageRequest,metadata?:{name?:string;description?:string}):Promise<ImageSource>{
 validateImageFile(file);
 const value=await request("images",{name:metadata?.name??defaultImageName(file),description:metadata?.description??"",data:await encodeFile(file)});
 if(!value.source?.id)throw new Error("Сервис не вернул изображение");
 return value.source;
}
