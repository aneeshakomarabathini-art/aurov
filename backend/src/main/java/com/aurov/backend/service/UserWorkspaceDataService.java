package com.aurov.backend.service;

import com.aurov.backend.entity.*;
import com.aurov.backend.repository.UserWorkspaceDataRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Service
public class UserWorkspaceDataService {
    private static final int MAX_KEY_LENGTH=190;
    private static final int MAX_VALUE_LENGTH=4_000_000;
    private final UserWorkspaceDataRepository repository;
    private final AuthService authService;
    public UserWorkspaceDataService(UserWorkspaceDataRepository repository, AuthService authService) { this.repository=repository; this.authService=authService; }

    @Transactional(readOnly=true)
    public Map<String,String> getValues(String authorization, Collection<String> rawKeys) {
        UserAccount user=authService.currentUserFromAuthorization(authorization); List<String> keys=normalizeKeys(rawKeys);
        if(keys.isEmpty()) return Map.of(); Map<String,String> result=new LinkedHashMap<>();
        repository.findByUserIdAndStorageKeyIn(user.getId(),keys).forEach(row->result.put(row.storageKey,row.storageValue)); return result;
    }
    @Transactional(readOnly=true)
    public List<String> listKeys(String authorization) {
        UserAccount user=authService.currentUserFromAuthorization(authorization);
        return repository.findByUserIdOrderByUpdatedAtDesc(user.getId()).stream().map(row->row.storageKey).distinct().toList();
    }
    @Transactional
    public Map<String,String> saveValues(String authorization, Map<String,Object> rawEntries) {
        UserAccount user=authService.currentUserFromAuthorization(authorization); Map<String,String> entries=normalizeEntries(rawEntries);
        if(entries.isEmpty()) return Map.of(); Map<String,UserWorkspaceData> existing=new HashMap<>();
        repository.findByUserIdAndStorageKeyIn(user.getId(),entries.keySet()).forEach(row->existing.put(row.storageKey,row));
        List<UserWorkspaceData> rows=new ArrayList<>();
        for(var entry:entries.entrySet()) { UserWorkspaceData row=existing.getOrDefault(entry.getKey(),new UserWorkspaceData()); row.userId=user.getId(); row.userRole=user.getRole().name(); row.storageKey=entry.getKey(); row.storageValue=entry.getValue(); rows.add(row); }
        repository.saveAll(rows); return entries;
    }
    @Transactional public long deleteValues(String authorization, Collection<String> rawKeys) { UserAccount user=authService.currentUserFromAuthorization(authorization); List<String> keys=normalizeKeys(rawKeys); return keys.isEmpty()?0:repository.deleteByUserIdAndStorageKeyIn(user.getId(),keys); }
    private Map<String,String> normalizeEntries(Map<String,Object> raw) { if(raw==null||raw.isEmpty())return Map.of(); Map<String,String> result=new LinkedHashMap<>(); raw.forEach((k,v)->{String key=normalizeKey(k);String value=v==null?"":String.valueOf(v);if(value.length()>MAX_VALUE_LENGTH)throw new IllegalArgumentException("Stored value is too large for key "+key);result.put(key,value);});return result; }
    private List<String> normalizeKeys(Collection<String> raw) { if(raw==null)return List.of();return raw.stream().filter(Objects::nonNull).map(this::normalizeKey).distinct().toList(); }
    private String normalizeKey(String raw) { String key=raw==null?"":raw.trim();if(key.isBlank())throw new IllegalArgumentException("Storage key is required");if(key.length()>MAX_KEY_LENGTH)throw new IllegalArgumentException("Storage key is too long");if(!key.matches("[A-Za-z0-9_.:@/\\-]+"))throw new IllegalArgumentException("Storage key contains unsupported characters");return key; }
}
