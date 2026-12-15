<script lang="ts">
	import bunny from '../../pics/bunny.webp';

	type Cell = { value: string; locked: boolean };

	let {
		cells,
		solved = false,
		marked = new Set<number>(),
		showBunny = false
	}: {
		cells: Cell[];
		solved?: boolean;
		marked?: Set<number>;
		showBunny?: boolean;
	} = $props();
</script>

<div class="inline-flex items-start gap-[0.35em] whitespace-nowrap font-mono text-sm">
	{#each cells as cell, i (i)}<span
			class="relative inline-flex h-[30px] flex-col items-center uppercase"
		><span
				class="inline-block w-[1ch] text-center leading-5 {cell.value
					? solved
						? ''
						: cell.locked
							? 'text-primary'
							: ''
					: 'text-foreground'}"
				>{#if cell.value}{cell.value}{:else}<span class="text-[0.7em]">・</span>{/if}</span
			><span
				class="absolute top-5 left-1/2 w-[1ch] -translate-x-1/2 text-center text-[8px] leading-none {solved ||
				!cell.value ||
				cell.locked
					? marked.has(i)
						? 'text-pink-500 [-webkit-text-stroke:0.3px_currentColor]'
						: i % 2 === 0
							? 'text-muted-foreground'
							: 'text-muted-foreground/60'
					: 'invisible'}">{i + 1}</span
			></span
		>{/each}
	{#if showBunny && solved}
		<img
			src={bunny}
			alt=""
			draggable="false"
			class="ml-2 inline-block h-4 w-4 self-center object-contain [image-rendering:pixelated] bunny-hop"
		/>
	{/if}
</div>
