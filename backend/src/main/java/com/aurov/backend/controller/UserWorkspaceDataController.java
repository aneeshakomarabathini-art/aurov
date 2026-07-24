package com.aurov.backend.controller;

import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.UserWorkspaceDataService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController @RequestMapping("/api/workspace-data")
public class UserWorkspaceDataController {
    private final UserWorkspaceDataService service;
    public UserWorkspaceDataController(UserWorkspaceDataService service){this.service=service;}
    @GetMapping public ApiResponse<Map<String,String>> getValues(@RequestHeader("Authorization") String authorization,@RequestParam(name="keys",defaultValue="") String keys){return ApiResponse.success("Workspace data fetched",service.getValues(authorization,splitKeys(keys)));}
    @GetMapping("/keys") public ApiResponse<List<String>> listKeys(@RequestHeader("Authorization") String authorization){return ApiResponse.success("Workspace keys fetched",service.listKeys(authorization));}
    @PutMapping public ApiResponse<Map<String,String>> saveValues(@RequestHeader("Authorization") String authorization,@RequestBody Map<String,Object> request){Object obj=request==null?null:request.get("entries");Map<String,Object> entries=new LinkedHashMap<>();if(obj instanceof Map<?,?> map)map.forEach((k,v)->entries.put(String.valueOf(k),v));return ApiResponse.success("Workspace data saved",service.saveValues(authorization,entries));}
    @DeleteMapping public ApiResponse<Map<String,Object>> deleteValues(@RequestHeader("Authorization") String authorization,@RequestParam(name="keys",defaultValue="") String keys){return ApiResponse.success("Workspace data deleted",Map.of("deleted",service.deleteValues(authorization,splitKeys(keys))));}
    private List<String> splitKeys(String raw){if(raw==null||raw.isBlank())return List.of();return Arrays.stream(raw.split(",")).map(String::trim).filter(v->!v.isBlank()).toList();}
}
