package com.safety.safetysystem.repo;



import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.safety.safetysystem.model.Officers;

public interface SafetyOfficerRepo extends JpaRepository<Officers, Integer> {

	@Query(nativeQuery = true,value="SELECT * FROM officers WHERE sid=:id")
	java.util.List <Officers> selectById(int id);
}
