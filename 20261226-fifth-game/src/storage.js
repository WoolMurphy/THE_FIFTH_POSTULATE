// Local-only storage. No access to the browser's storage object until create().
(function installStorage(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  const prefix = 'the-fifth-postulate.game.1.';
  const maxSize = 768 * 1024;
  const slotName = /^(auto(\.[\w-]{1,48})?|entry\.[\w-]{1,48}\.[\w-]{1,48}|manual[1-4]|profile|settings|resume|lab\.L(?:01|06|08|09|11|14|16))$/;
  const fail = message => { throw new Error(message); };
  const safeId = id => typeof id === 'string' && slotName.test(id) ? id : fail('未知记录槽');
  const plain = value => value && typeof value === 'object' && !Array.isArray(value);
  // Bounded JSON trees only. Never merge arbitrary imported keys into live prototypes.
  function checkTree(root) {
    const stack = [[root, 0]];
    let budget = 60000;
    while (stack.length) {
      const [v, depth] = stack.pop();
      if (--budget < 0 || depth > 25) fail('记录过大或嵌套过深');
      if (v == null || typeof v === 'boolean') {
        if (v === undefined) fail('记录含缺失字段');
      } else if (typeof v === 'string') {
        if (v.length > 65536) fail('文本超长');
      } else if (typeof v === 'number') {
        if (!Number.isFinite(v)) fail('记录含无效数值');
      } else if (typeof v === 'object') {
        if (Array.isArray(v)) {
          if (v.length > 8192) fail('列表过长');
          for (const cell of v) stack.push([cell, depth + 1]);
        } else {
          const proto = Object.getPrototypeOf(v);
          if (proto !== Object.prototype && proto !== null) fail('无效的数据对象');
          for (const key of Object.keys(v)) {
            if (key === '__proto__' || key === 'constructor' || key === 'prototype' || key.length > 192) {
              fail('无效的记录字段');
            }
            stack.push([v[key], depth + 1]);
          }
        }
      } else fail('记录含非 JSON 类型');
    }
    return root;
  }

  // Adler-style sum over JS code units, for detecting accidental truncation or edits only.
  function checksum(text) {
    let a = 1, b = 0;
    for (let i = 0; i < text.length; i++) {
      a = (a + text.charCodeAt(i)) % 65521;
      b = (b + a) % 65521;
    }
    return (b * 65536 + a).toString(16).padStart(8, '0');
  }
  function encode(payload, kind, generation, time) {
    checkTree(payload);
    const data = JSON.stringify({kind, generation, time, payload});
    const raw = JSON.stringify({format:'FP1', sum:checksum(data), data});
    if (raw.length > maxSize) fail('记录超过单槽上限');
    return raw;
  }
  function decode(raw, expectedKind = 'save') {
    if (typeof raw !== 'string' || !raw.length || raw.length > maxSize) fail('记录大小无效');
    let envelope, record;
    try { envelope = JSON.parse(raw); } catch { fail('记录无法解析'); }
    if (!plain(envelope) || envelope.format !== 'FP1' || typeof envelope.data !== 'string' ||
        envelope.sum !== checksum(envelope.data)) fail('记录校验失败或版本不同');
    try { record = JSON.parse(envelope.data); } catch { fail('记录内容无法解析'); }
    if (!plain(record) || record.kind !== expectedKind || !Number.isSafeInteger(record.generation) ||
        record.generation < 1 || record.generation > 1e12 || !Number.isSafeInteger(record.time) ||
        record.time < 0 || record.time > 8640000000000000 || !plain(record.payload)) fail('记录格式不受支持');
    checkTree(record.payload);
    return record;
  }
  const kindFor = slot => slot.startsWith('lab.')?'lab':['settings','profile','resume'].includes(slot)?slot:'save';
  const keyFor = (slot, index) => prefix + safeId(slot) + '.' + index;
  function create(options = {}) {
    const volatile = new Map();
    const hiddenBase = new Map();
    const clock = options.now || Date.now;
    const errors = new Map();
    let disk;
    try { disk = 'storage' in options ? options.storage : global.localStorage; } catch { disk = null; }
    function onDisk(key) {
      try {return disk?disk.getItem(key):null;} catch {return null;}
    }
    function rawAt(key) {
      return volatile.has(key)?volatile.get(key):onDisk(key);
    }
    function underlyingChanged(slot) {
      // An older failed write may be shadowing a newer on-disk generation
      // from another tab. Never overwrite or remove that unseen record.
      return [0,1].some(i=>{
        const key=keyFor(slot,i);
        return hiddenBase.has(key)&&hiddenBase.get(key)!==onDisk(key);
      });
    }
    // Migration may fill only a genuinely unused slot. A damaged record
    // or a denied read is not evidence of free space. With no storage
    // backend at all the operation stays entirely in this page.
    function empty(slot) {
      for(const i of [0,1]){
        const key=keyFor(slot,i);
        if(volatile.has(key))return false;
        try {if(disk&&disk.getItem(key)!==null)return false;}catch {return false;}
      }
      return true;
    }
    function all(slot, validate, durableOnly=false) {
      const available = [];
      let damaged = 0;
      let reason = '';
      for (let index = 0; index < 2; index++) {
        const key = keyFor(slot, index);
        const raw = durableOnly?onDisk(key):rawAt(key);
        if (raw == null) continue;
        try {
          const record = decode(raw, kindFor(slot));
          if (validate && !validate(record.payload)) fail('内容与当前版本不兼容');
          available.push({...record, raw, index, persistent:!volatile.has(key)});
        } catch (err) {
          damaged++;
          reason = String(err.message || err);
        }
      }
      available.sort((a,b) => b.generation - a.generation || b.time - a.time || b.index - a.index);
      return {available, damaged, reason};
    }
    function read(slot, validate) {
      const {available, damaged, reason} = all(slot, validate);
      return {current:available[0] || null, previous:available[1] || null, damaged, reason};
    }
    // Each write replaces only the older copy. An interrupted write leaves the last good copy.
    // expectedRaw catches stale tabs where detectable. Web Storage provides no cross-window CAS.
    function write(slot, payload, options = {}) {
      safeId(slot);
      if (!plain(payload)) fail('记录必须是对象');
      const {current,damaged} = read(slot, options.validate);
      if (underlyingChanged(slot)||('expectedRaw' in options && (current?.raw ?? null) !== options.expectedRaw)) {
        return {ok:false, conflict:true, persistent:false, reason:'另一个窗口已更新此槽'};
      }
      if (options.validate && !options.validate(payload)) fail('拒绝保存无效状态');
      const duplicate=!!(!damaged&&current&&options.unchanged?.(current.payload,payload));
      if(duplicate&&current.persistent){
        return {ok:true,persistent:true,raw:current.raw,unchanged:true,reason:''};
      }
      // Retry an identical temporary generation in place so regaining
      // storage access never evicts the sole durable predecessor.
      let index = current ? (duplicate?current.index:1-current.index) : 0;
      if(current&&!current.persistent) {
        const durable=all(slot,options.validate,true).available[0];
        if(durable)index=1-durable.index;
      }
      const key = keyFor(slot, index);
      const raw = duplicate?current.raw:encode(payload,kindFor(slot),(current?.generation||0)+1,clock());
      const prior=onDisk(key);
      if(options.onlyEmpty&&!empty(slot))return {ok:false,conflict:true,persistent:false,reason:'槽位已有记录或暂时无法读取'};
      let persistent = false;
      try {
        if (!disk) fail('浏览器未提供本地存储');
        disk.setItem(key, raw);
        if (disk.getItem(key) !== raw) fail('浏览器未保留记录');
        volatile.delete(key);
        hiddenBase.delete(key);
        if(duplicate&&index!==current.index){
          const other=keyFor(slot,current.index);
          volatile.delete(other);hiddenBase.delete(other);
        }
        errors.delete(slot);
        persistent = true;
      } catch (err) {
        if(!hiddenBase.has(key))hiddenBase.set(key,prior);
        volatile.set(key, raw);
        errors.set(slot, err?.name === 'QuotaExceededError' ? '本地空间不足' : '本地存储不可用');
      }
      return {ok:true, persistent, raw, reason:errors.get(slot) || ''};
    }
    const revision=slot=>{
      const keys=[keyFor(slot,0),keyFor(slot,1)];
      return [...keys.map(rawAt),...keys.map(onDisk)];
    };
    function remove(slot,expected) {
      if(underlyingChanged(slot))return false;
      if(expected!==undefined&&(!Array.isArray(expected)||expected.length!==4||
        !revision(slot).every((raw,i)=>raw===expected[i])))return false;
      let ok = true;
      for (const index of [0,1]) {
        const key = keyFor(slot, index);
        try { disk?.removeItem(key); } catch { ok = false; }
        volatile.delete(key);
        hiddenBase.delete(key);
      }
      if (ok) errors.delete(slot);
      return ok;
    }
    return Object.freeze({
      read, write, remove, revision, empty,
      get persistent() { return !!disk && errors.size === 0; },
      get warnings() { return Array.from(errors.entries()); }
    });
  }
  game.Storage = Object.freeze({create, decode, encode, checkTree, prefix, maxSize, checksum});
})(globalThis);
