import { request } from '@umijs/max';

/**
 * doGet
 * @param url 请求路径
 * @param params params
 * @param options options
 */
export async function doGet( url: string, params?: { [key: string]: any }, options?: { [key: string]: any } ) {
  return request(url, {
    method: 'GET',
    params: params,
    ...options,
  }).catch((error) => {
    if (!options?.catchError) {
      throw error;
    }
  });
}

/**
 * doPost
 * @param url 请求路径
 * @param data data
 * @param options options
 */
export async function doPost(url: string, data?: { [key: string]: any }, options?: { [key: string]: any } ) {
  return request(url, {
    method: 'POST',
    ...options,
    data: data,
  }).catch((error) => {
    if (!options?.catchError) {
      throw error;
    }
  });
}

/**
 * doPostForm post提交表单
 * @param url 请求路径
 * @param data 表单参数
 * @param options options
 */
export async function doPostFrom(url: string, data?: { [key: string]: any }, options?: { [key: string]: any } ) {
  const fromData = new FormData();
  Object.entries(data ?? {}).forEach((entity) => {
    const key = entity[0];
    const value = entity[1];
    if (value instanceof Array) {
      value.forEach((item) => {
        fromData.append(key, item);
      });
    } else {
      fromData.append(key, value);
    }
  });

  let headers = options && options.headers;
  return request(url, {
    method: 'POST',
    data: fromData,
    ...options,
    headers: {
      ...headers,
      'Content-Type': 'multipart/form-data',
    },
  }).catch((error) => {
    if (!options?.catchError) {
      throw error;
    }
  });
}

/** 读取签名附件文件，不向对象存储发送 ERP 登录凭据。 */
export async function loadAttachmentFile(url: string, signal: AbortSignal): Promise<Blob> {
  const address = new URL(url, window.location.href);
  if (!['https:', 'http:'].includes(address.protocol)) throw new Error('Invalid attachment URL');
  const response = await fetch(address, { credentials: 'omit', signal });
  if (!response.ok) throw new Error('Attachment unavailable');
  const file = await response.blob();
  if (!file.size) throw new Error('Empty attachment');
  return file;
}
