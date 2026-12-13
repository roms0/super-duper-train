import type { Arrangement } from './generate.js';

/**
 * Слова и вопросы в файле кроссворда хранятся в base64,
 * чтобы их нельзя было прочитать в json случайным взглядом.
 * Это не шифрование — только маскировка.
 */
const PREFIX = 'b64:';

export function encodeText(text: string): string {
	const bytes = new TextEncoder().encode(text);
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return PREFIX + btoa(binary);
}

export function decodeText(value: string): string {
	if (!value.startsWith(PREFIX)) return value;
	const binary = atob(value.slice(PREFIX.length));
	return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

export function encodeArrangement(arrangement: Arrangement): Arrangement {
	return {
		...arrangement,
		data: arrangement.data.map((item) => ({
			...item,
			w: encodeText(item.w),
			q: encodeText(item.q)
		}))
	};
}

export function decodeArrangement(arrangement: Arrangement): Arrangement {
	return {
		...arrangement,
		data: arrangement.data.map((item) => ({
			...item,
			w: decodeText(item.w),
			q: decodeText(item.q)
		}))
	};
}
